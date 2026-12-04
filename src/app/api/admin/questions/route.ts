import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("questions")
      .select(
        "id, order_no, focus_section, question_text, option_a, option_b, option_c, option_d, correct_answer, created_at"
      )
      .order("order_no", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Gagal mengambil daftar pertanyaan." },
        { status: 500 }
      );
    }

    return NextResponse.json({ questions: data ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
