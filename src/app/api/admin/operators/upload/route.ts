import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { parseOperatorsExcel } from "@/lib/excel";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const mode = String(formData.get("mode") ?? "upsert").toLowerCase();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel (.xlsx) wajib dilampirkan." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { rows, errors, warnings, sheetName } = parseOperatorsExcel(buffer);
    if (errors.length > 0 || rows.length === 0) {
      return NextResponse.json(
        {
          error: "Format Excel NIK tidak valid. Database NIK TIDAK diubah.",
          details: [...errors, ...warnings],
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    if (mode === "replace") {
      const { error: rpcError } = await supabase.rpc("replace_all_operators", {
        p_operators: rows,
      });

      if (rpcError) {
        console.error("[operators/upload] RPC error:", rpcError);
        return NextResponse.json(
          { error: `Gagal menimpa database NIK: ${rpcError.message}` },
          { status: 500 }
        );
      }
    } else {
      const payload = rows.map((r) => ({
        nik: r.nik,
        nama: r.nama,
        departemen: r.departemen,
        jabatan: r.jabatan,
        is_active: true,
        updated_at: new Date().toISOString(),
      }));

      const { error: upsertError } = await supabase
        .from("operators")
        .upsert(payload, { onConflict: "nik" });

      if (upsertError) {
        console.error("[operators/upload] Upsert error:", upsertError);
        return NextResponse.json(
          { error: `Gagal memperbarui database NIK: ${upsertError.message}` },
          { status: 500 }
        );
      }
    }

    const { data: operators } = await supabase
      .from("operators")
      .select("id, nik, nama, departemen, jabatan, is_active, created_at")
      .order("nik", { ascending: true });

    return NextResponse.json({
      count: rows.length,
      mode,
      sheetName,
      warnings,
      message:
        mode === "replace"
          ? `Berhasil menimpa database NIK dengan ${rows.length} data baru (sheet "${sheetName}").`
          : `Berhasil menambahkan/memperbarui ${rows.length} NIK operator (sheet "${sheetName}").`,
      operators: operators ?? [],
    });
  } catch (err) {
    console.error("[operators/upload] Unexpected error:", err);
    const message =
      err instanceof Error ? err.message : "Gagal memproses file Excel NIK.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
