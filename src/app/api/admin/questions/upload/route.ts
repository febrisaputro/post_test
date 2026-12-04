import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { parseQuestionsExcel } from "@/lib/excel";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel (.xlsx) wajib dilampirkan." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { rows, errors } = parseQuestionsExcel(buffer);
    if (errors.length > 0 || rows.length === 0) {
      return NextResponse.json(
        {
          error: "Format Excel pertanyaan tidak valid. Data sebelumnya TIDAK diubah.",
          details: errors,
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Timpa seluruh pertanyaan secara atomic via RPC replace_all_questions
    const { data: insertedCount, error: rpcError } = await supabase.rpc(
      "replace_all_questions",
      { p_questions: rows }
    );

    if (rpcError) {
      console.error("[questions/upload] RPC error:", rpcError);
      return NextResponse.json(
        {
          error: `Gagal menyimpan pertanyaan ke database: ${rpcError.message}`,
        },
        { status: 500 }
      );
    }

    const { data: updatedQuestions } = await supabase
      .from("questions")
      .select(
        "id, order_no, focus_section, question_text, option_a, option_b, option_c, option_d, correct_answer, created_at"
      )
      .order("order_no", { ascending: true });

    return NextResponse.json({
      count: insertedCount ?? rows.length,
      message: `Berhasil mengupload ${insertedCount ?? rows.length} pertanyaan baru (seluruh pertanyaan sebelumnya telah ditimpa).`,
      questions: updatedQuestions ?? [],
    });
  } catch (err) {
    console.error("[questions/upload] Unexpected error:", err);
    const message =
      err instanceof Error ? err.message : "Gagal memproses file Excel.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
