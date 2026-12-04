import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { buildResultsExportWorkbook } from "@/lib/excel";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const submissionId = searchParams.get("id");
    const exportType = searchParams.get("export");

    const supabase = getSupabaseAdmin();

    // Detail 1 submission
    if (submissionId) {
      const { data: submission, error: subErr } = await supabase
        .from("submissions")
        .select("*")
        .eq("id", submissionId)
        .maybeSingle();

      if (subErr || !submission) {
        return NextResponse.json(
          { error: "Data submission tidak ditemukan." },
          { status: 404 }
        );
      }

      const { data: details, error: detErr } = await supabase
        .from("submission_answers")
        .select("*")
        .eq("submission_id", submissionId)
        .order("order_no", { ascending: true });

      if (detErr) {
        return NextResponse.json(
          { error: "Gagal mengambil detail jawaban." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        submission,
        details: details ?? [],
      });
    }

    // Daftar semua submission (terbaru di atas)
    const { data: submissions, error } = await supabase
      .from("submissions")
      .select(
        "id, nik, operator_name, departemen, total_questions, correct_count, wrong_count, score_percent, is_timeout, submitted_at"
      )
      .order("submitted_at", { ascending: false })
      .limit(500);

    if (error) {
      return NextResponse.json(
        { error: "Gagal mengambil rekap hasil kuisioner." },
        { status: 500 }
      );
    }

    if (exportType === "xlsx") {
      const buffer = buildResultsExportWorkbook(submissions ?? []);
      const today = new Date().toISOString().slice(0, 10);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="rekap-kuisioner-operator-${today}.xlsx"`,
        },
      });
    }

    return NextResponse.json({ submissions: submissions ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
