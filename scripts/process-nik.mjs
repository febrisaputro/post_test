/**
 * Proses file Excel Database NIK (format HR: kolom NIP/NIK, Nama, Departement, Jabatan, ...)
 * menjadi:
 *   1. data/nik-operator-clean.xlsx  -> siap upload di /admin (tab Database NIK)
 *   2. data/seed-operators.sql       -> alternatif: paste di Supabase SQL Editor
 *
 * Pemakaian: node scripts/process-nik.mjs "path/ke/data_OP.xlsx"
 * Folder data/ di-.gitignore karena berisi data pribadi karyawan.
 */
import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";

const input = process.argv[2];
if (!input) {
  console.error('Pemakaian: node scripts/process-nik.mjs "path/ke/file.xlsx"');
  process.exit(1);
}

const norm = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, "");
const NIK = ["nik", "nip", "nomorindukkaryawan", "nomorindukpegawai", "idkaryawan", "employeeid", "badge"];
const NAMA = ["nama", "namaoperator", "namakaryawan", "name"];
const DEPT = ["departemen", "departement", "department", "dept", "bagian", "line", "unit"];
const JAB = ["jabatan", "posisi", "position", "title"];
const clean = (v) => String(v ?? "").trim().replace(/\s+/g, " ");

const wb = XLSX.read(fs.readFileSync(input), { type: "buffer" });
const sheetName =
  wb.SheetNames.find((n) => {
    const hdr = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" })[0] || [];
    return hdr.some((h) => NIK.includes(norm(h)));
  }) || wb.SheetNames[0];

const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: "", raw: false });
const pick = (row, aliases) => {
  for (const [k, v] of Object.entries(row)) if (aliases.includes(norm(k))) return clean(v);
  return "";
};

const map = new Map();
const skipped = [];
let dup = 0;
rawRows.forEach((r, i) => {
  const nik = pick(r, NIK).replace(/\s+/g, "").toUpperCase();
  const nama = pick(r, NAMA);
  const departemen = pick(r, DEPT);
  const jabatan = pick(r, JAB);
  if (!nik && !nama && !departemen) return;
  if (!nik || nik === "-") return skipped.push(`Baris ${i + 2}: ${nama || "(tanpa nama)"}`);
  if (map.has(nik)) dup++;
  map.set(nik, { nik, nama, departemen, jabatan });
});
const rows = [...map.values()].sort((a, b) => a.nik.localeCompare(b.nik));

const outDir = path.join(process.cwd(), "data");
fs.mkdirSync(outDir, { recursive: true });

// 1. Excel bersih (kolom NIK diformat TEXT agar nol di depan aman)
const ws = XLSX.utils.aoa_to_sheet([
  ["NIK", "Nama", "Departemen", "Jabatan"],
  ...rows.map((r) => [r.nik, r.nama, r.departemen, r.jabatan]),
]);
for (let i = 2; i <= rows.length + 1; i++) {
  const c = ws[`A${i}`];
  if (c) { c.t = "s"; c.z = "@"; }
}
ws["!cols"] = [{ wch: 12 }, { wch: 34 }, { wch: 20 }, { wch: 22 }];
const outWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(outWb, ws, "Template NIK");
const xlsxPath = path.join(outDir, "nik-operator-clean.xlsx");
fs.writeFileSync(xlsxPath, XLSX.write(outWb, { type: "buffer", bookType: "xlsx" }));

// 2. SQL seed (hapus NIK dummy OP001-OP005, upsert data real)
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const values = rows
  .map((r) => `  (${q(r.nik)}, ${q(r.nama)}, ${q(r.departemen)}, ${q(r.jabatan)}, true)`)
  .join(",\n");
const sql = `-- Seed Database NIK Operator (sumber: ${path.basename(input)}, sheet "${sheetName}")
-- Total: ${rows.length} NIK. Jalankan SETELAH supabase/schema.sql.
begin;

delete from public.operators where nik in ('OP001','OP002','OP003','OP004','OP005');

insert into public.operators (nik, nama, departemen, jabatan, is_active)
values
${values}
on conflict (nik) do update set
  nama = excluded.nama,
  departemen = excluded.departemen,
  jabatan = excluded.jabatan,
  is_active = true,
  updated_at = now();

commit;
`;
const sqlPath = path.join(outDir, "seed-operators.sql");
fs.writeFileSync(sqlPath, sql, "utf8");

// Ringkasan
const count = (key) =>
  rows.reduce((acc, r) => ((acc[r[key] || "(kosong)"] = (acc[r[key] || "(kosong)"] || 0) + 1), acc), {});
console.log(JSON.stringify({
  sheetName,
  totalValid: rows.length,
  duplikat: dup,
  dilewati: skipped,
  perDepartemen: count("departemen"),
  perJabatan: count("jabatan"),
  output: [xlsxPath, sqlPath],
}, null, 2));
