import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type {
  AnswerOption,
  CorrectAnswerValue,
  SectionScoreSummary,
  SubmissionAnswerResult,
} from "@/types/quiz";

const VALID_OPTIONS = new Set<string>(["A", "B", "C", "D"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      nik?: string;
      answers?: Record<string, string>;
      isTimeout?: boolean;
    };

    const normalizedNik = (body.nik ?? "").trim().toUpperCase();
    const answers = body.answers ?? {};
    const isTimeout = Boolean(body.isTimeout);

    if (!normalizedNik) {
      return NextResponse.json(
        { error: "NIK tidak ditemukan. Silakan masuk ulang." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // 1. Verifikasi ulang NIK terdaftar
    const { data: operator, error: opError } = await supabase
      .from("operators")
      .select("id, nik, nama, departemen, is_active")
      .eq("nik", normalizedNik)
      .eq("is_active", true)
      .maybeSingle();

    if (opError) {
      console.error("[quiz/submit] operator error:", opError);
      return NextResponse.json(
        { error: "Gagal memverifikasi NIK operator." },
        { status: 500 }
      );
    }

    if (!operator) {
      return NextResponse.json(
        { error: "NIK tidak terdaftar atau tidak aktif." },
        { status: 403 }
      );
    }

    // 2. Ambil seluruh pertanyaan aktif beserta kunci jawaban (di server)
    const { data: questions, error: qError } = await supabase
      .from("questions")
      .select(
        "id, order_no, focus_section, question_text, option_a, option_b, option_c, option_d, correct_answer"
      )
      .order("order_no", { ascending: true });

    if (qError || !questions || questions.length === 0) {
      console.error("[quiz/submit] questions error:", qError);
      return NextResponse.json(
        { error: "Pertanyaan kuisioner tidak ditemukan." },
        { status: 400 }
      );
    }

    // 3. Validasi & grading jawaban (saat timeout, soal kosong diizinkan dan dihitung salah)
    const unanswered: number[] = [];
    const gradedDetails: SubmissionAnswerResult[] = [];
    let correctCount = 0;

    for (const q of questions) {
      const selected = String(answers[q.id] ?? "")
        .trim()
        .toUpperCase();
      const isAnswered = VALID_OPTIONS.has(selected);
      const correctAns = String(q.correct_answer)
        .trim()
        .toUpperCase() as CorrectAnswerValue;

      if (!isAnswered) {
        unanswered.push(q.order_no);
        if (!isTimeout) {
          continue;
        }
        gradedDetails.push({
          question_id: q.id,
          order_no: q.order_no,
          focus_section: (q.focus_section || "Umum").trim() || "Umum",
          question_text: q.question_text,
          option_a: q.option_a,
          option_b: q.option_b,
          option_c: q.option_c,
          option_d: q.option_d,
          selected_answer: null,
          correct_answer: correctAns,
          is_correct: false,
        });
        continue;
      }

      const isCorrect = correctAns === "SURVEI" || selected === correctAns;
      if (isCorrect) correctCount += 1;

      gradedDetails.push({
        question_id: q.id,
        order_no: q.order_no,
        focus_section: (q.focus_section || "Umum").trim() || "Umum",
        question_text: q.question_text,
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d,
        selected_answer: selected as AnswerOption,
        correct_answer: correctAns,
        is_correct: isCorrect,
      });
    }

    if (!isTimeout && unanswered.length > 0) {
      return NextResponse.json(
        {
          error: `Masih ada pertanyaan yang belum dijawab (Nomor: ${unanswered.join(", ")}). Mohon lengkapi semua jawaban sebelum submit.`,
        },
        { status: 400 }
      );
    }

    const totalQuestions = questions.length;
    const wrongCount = totalQuestions - correctCount;
    const scorePercent = Number(
      ((correctCount / totalQuestions) * 100).toFixed(2)
    );

    // 4. Simpan header submission ke database
    const { data: submission, error: subError } = await supabase
      .from("submissions")
      .insert({
        operator_id: operator.id,
        nik: operator.nik,
        operator_name: operator.nama ?? "",
        departemen: operator.departemen ?? "",
        total_questions: totalQuestions,
        correct_count: correctCount,
        wrong_count: wrongCount,
        score_percent: scorePercent,
        is_timeout: isTimeout,
      })
      .select("id, submitted_at")
      .single();

    if (subError || !submission) {
      console.error("[quiz/submit] insert submission error:", subError);
      return NextResponse.json(
        { error: "Gagal menyimpan hasil kuisioner ke database." },
        { status: 500 }
      );
    }

    // 5. Simpan detail jawaban (snapshot soal + pilihan + kunci) ke submission_answers
    const detailRows = gradedDetails.map((d) => ({
      submission_id: submission.id,
      question_id: d.question_id,
      order_no: d.order_no,
      focus_section: d.focus_section,
      question_text: d.question_text,
      option_a: d.option_a,
      option_b: d.option_b,
      option_c: d.option_c,
      option_d: d.option_d,
      selected_answer: d.selected_answer,
      correct_answer: d.correct_answer,
      is_correct: d.is_correct,
    }));

    const { error: detailError } = await supabase
      .from("submission_answers")
      .insert(detailRows);

    if (detailError) {
      console.error("[quiz/submit] insert detail error:", detailError);
      // Rollback header jika detail gagal disimpan
      await supabase.from("submissions").delete().eq("id", submission.id);
      return NextResponse.json(
        { error: "Gagal menyimpan rincian jawaban ke database." },
        { status: 500 }
      );
    }

    // Hitung ringkasan skor per Fokus Section (pertahankan urutan section)
    const sectionMap = new Map<string, { total: number; correct: number }>();
    for (const d of gradedDetails) {
      const sec = d.focus_section || "Umum";
      const stat = sectionMap.get(sec) ?? { total: 0, correct: 0 };
      stat.total += 1;
      if (d.is_correct) stat.correct += 1;
      sectionMap.set(sec, stat);
    }
    const sectionScores: SectionScoreSummary[] = Array.from(
      sectionMap.entries()
    ).map(([focus_section, stat]) => ({
      focus_section,
      total_questions: stat.total,
      correct_count: stat.correct,
      wrong_count: stat.total - stat.correct,
      score_percent: Number(((stat.correct / stat.total) * 100).toFixed(2)),
    }));

    // 6. Kembalikan hasil lengkap beserta skor per section & jawaban benar untuk setiap pertanyaan
    return NextResponse.json({
      submission_id: submission.id,
      nik: operator.nik,
      operator_name: operator.nama ?? "",
      departemen: operator.departemen ?? "",
      total_questions: totalQuestions,
      correct_count: correctCount,
      wrong_count: wrongCount,
      unanswered_count: unanswered.length,
      score_percent: scorePercent,
      is_timeout: isTimeout,
      submitted_at: submission.submitted_at,
      section_scores: sectionScores,
      details: gradedDetails,
    });
  } catch (err) {
    console.error("[quiz/submit] Unexpected error:", err);
    const message =
      err instanceof Error ? err.message : "Terjadi kesalahan pada server.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
