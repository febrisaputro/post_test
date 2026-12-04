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
      .from("operators")
      .select("id, nik, nama, departemen, jabatan, is_active, created_at")
      .order("nik", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Gagal mengambil daftar NIK operator." },
        { status: 500 }
      );
    }

    return NextResponse.json({ operators: data ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
