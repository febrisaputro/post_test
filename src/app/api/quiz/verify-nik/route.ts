import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { nik?: string };
    const normalizedNik = (body.nik ?? "").trim().toUpperCase();

    if (!normalizedNik) {
      return NextResponse.json(
        { error: "Silakan masukkan NIK Anda terlebih dahulu." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Toleransi nol di depan: jika operator mengetik "4492", coba juga "004492" (NIK standar 6 digit)
    const candidates = [normalizedNik];
    if (/^\d+$/.test(normalizedNik) && normalizedNik.length < 6) {
      candidates.push(normalizedNik.padStart(6, "0"));
    }

    const { data: operator, error: opError } = await supabase
      .from("operators")
      .select("id, nik, nama, departemen, is_active")
      .in("nik", candidates)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (opError) {
      console.error("[verify-nik] Supabase operator error:", opError);
      return NextResponse.json(
        { error: "Gagal memverifikasi NIK ke database." },
        { status: 500 }
      );
    }

    if (!operator) {
      return NextResponse.json(
        {
          error: `NIK "${normalizedNik}" tidak terdaftar. Pastikan NIK sesuai atau hubungi Admin/Supervisor.`,
        },
        { status: 404 }
      );
    }

    // Ambil pertanyaan aktif TANPA kolom correct_answer agar kunci jawaban tidak bocor ke browser
    const { data: questions, error: qError } = await supabase
      .from("questions")
      .select("id, order_no, focus_section, question_text, option_a, option_b, option_c, option_d")
      .order("order_no", { ascending: true });

    if (qError) {
      console.error("[verify-nik] Supabase questions error:", qError);
      return NextResponse.json(
        { error: "Gagal mengambil daftar pertanyaan dari database." },
        { status: 500 }
      );
    }

    if (!questions || questions.length === 0) {
      return NextResponse.json(
        {
          error:
            "Belum ada pertanyaan kuisioner yang tersedia. Silakan hubungi Admin untuk mengupload pertanyaan.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      operator: {
        id: operator.id,
        nik: operator.nik,
        nama: operator.nama,
        departemen: operator.departemen,
      },
      questions,
    });
  } catch (err) {
    console.error("[verify-nik] Unexpected error:", err);
    const message =
      err instanceof Error ? err.message : "Terjadi kesalahan pada server.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
