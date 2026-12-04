import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";

const DUMMY_QUESTIONS = [
  {
    order_no: 1,
    focus_section: "K3 & Keselamatan Kerja",
    question_text:
      "Apa langkah pertama yang wajib dilakukan operator sebelum menyalakan mesin produksi?",
    option_a: "Langsung menekan tombol start agar target cepat tercapai",
    option_b:
      "Melakukan pemeriksaan kondisi mesin, area kerja, dan kelengkapan APD",
    option_c: "Menunggu rekan kerja menyalakan mesin terlebih dahulu",
    option_d: "Mematikan seluruh lampu indikator pada panel mesin",
    correct_answer: "B",
  },
  {
    order_no: 2,
    focus_section: "K3 & Keselamatan Kerja",
    question_text:
      "Jika menemukan kabel mesin terkelupas atau bau terbakar saat beroperasi, tindakan yang paling tepat adalah?",
    option_a: "Tetap melanjutkan produksi hingga shift selesai",
    option_b: "Memperbaiki kabel sendiri tanpa mematikan sumber listrik",
    option_c:
      "Menekan tombol emergency stop, mengamankan area, dan segera melapor ke supervisor/maintenance",
    option_d: "Menutup bagian kabel yang terkelupas dengan lakban kertas",
    correct_answer: "C",
  },
  {
    order_no: 3,
    focus_section: "SOP & Administrasi Produksi",
    question_text:
      "Mengapa pencatatan data produksi (checksheet) wajib diisi secara akurat setiap shift?",
    option_a:
      "Untuk memastikan ketertelusuran kualitas, memantau performa mesin, dan bahan evaluasi tim",
    option_b: "Hanya sebagai formalitas agar terlihat sibuk",
    option_c: "Agar operator bisa pulang lebih awal dari jadwal",
    option_d: "Supaya jumlah produk cacat tidak perlu dilaporkan",
    correct_answer: "A",
  },
  {
    order_no: 4,
    focus_section: "5R & Budaya Kerja",
    question_text:
      "Apa arti utama dari prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin) di area kerja operator?",
    option_a: "Menumpuk semua peralatan di satu sudut mesin",
    option_b: "Membersihkan area kerja hanya saat ada audit manajemen",
    option_c: "Memindahkan barang rusak ke area line lain",
    option_d:
      "Menjaga area kerja tetap tertata, bersih, aman, dan menjadi kebiasaan kerja harian",
    correct_answer: "D",
  },
  {
    order_no: 5,
    focus_section: "Kualitas & Standar Produk",
    question_text:
      "Ketika menemukan produk dengan cacat (defect) melebihi standar kualitas, apa yang harus dilakukan operator?",
    option_a:
      "Tetap mencampurkannya ke batch produk bagus agar kuantitas terpenuhi",
    option_b:
      "Memisahkan produk ke area karantina/NG dan melaporkannya sesuai SOP",
    option_c: "Membuangnya diam-diam tanpa mencatat di laporan",
    option_d: "Mengabaikannya karena bukan tanggung jawab operator",
    correct_answer: "B",
  },
];

const DUMMY_OPERATORS = [
  { nik: "OP001", nama: "Budi Santoso", departemen: "Produksi Line A" },
  { nik: "OP002", nama: "Siti Aminah", departemen: "Produksi Line B" },
  { nik: "OP003", nama: "Agus Wijaya", departemen: "Quality Control" },
  { nik: "OP004", nama: "Dewi Lestari", departemen: "Packaging" },
  { nik: "OP005", nama: "Rudi Hartono", departemen: "Maintenance" },
];

const outDir = path.join(process.cwd(), "templates");
fs.mkdirSync(outDir, { recursive: true });

// 1. Template Pertanyaan
const wbQ = XLSX.utils.book_new();
const wsQ = XLSX.utils.aoa_to_sheet([
  [
    "No",
    "Fokus Section",
    "Pertanyaan",
    "Pilihan A",
    "Pilihan B",
    "Pilihan C",
    "Pilihan D",
    "Jawaban Benar",
  ],
  ...DUMMY_QUESTIONS.map((q) => [
    q.order_no,
    q.focus_section,
    q.question_text,
    q.option_a,
    q.option_b,
    q.option_c,
    q.option_d,
    q.correct_answer,
  ]),
]);
wsQ["!cols"] = [
  { wch: 6 },
  { wch: 28 },
  { wch: 56 },
  { wch: 36 },
  { wch: 36 },
  { wch: 36 },
  { wch: 36 },
  { wch: 16 },
];
XLSX.utils.book_append_sheet(wbQ, wsQ, "Template Pertanyaan");

const wsQGuide = XLSX.utils.aoa_to_sheet([
  ["PETUNJUK PENGISIAN TEMPLATE PERTANYAAN KUISIONER OPERATOR"],
  [""],
  ["1. Jangan mengubah nama kolom header pada baris ke-1 di sheet 'Template Pertanyaan'."],
  ["2. Kolom wajib diisi: Fokus Section, Pertanyaan, Pilihan A, Pilihan B, Pilihan C, Pilihan D, Jawaban Benar."],
  ["3. Kolom 'Fokus Section' digunakan untuk mengelompokkan pertanyaan per topik/bagian (mis. K3 & Keselamatan Kerja, Kualitas & Standar Produk, 5R, SOP)."],
  ["   Pertanyaan dengan nama Fokus Section yang sama akan otomatis dikelompokkan dalam 1 bagian dan dihitung skor per section-nya."],
  ["4. Kolom 'Jawaban Benar' berisi huruf A, B, C, D, atau 'SURVEI' (khusus pertanyaan survei — semua pilihan jawaban dianggap benar)."],
  ["5. 5 baris contoh yang tersedia adalah pertanyaan dummy. Hapus atau ganti dengan soal real Anda."],
  ["6. Setiap upload file pertanyaan di Admin Panel akan MENIMPA seluruh pertanyaan sebelumnya."],
]);
wsQGuide["!cols"] = [{ wch: 105 }];
XLSX.utils.book_append_sheet(wbQ, wsQGuide, "Petunjuk");

const qPath = path.join(outDir, "template-pertanyaan-kuisioner.xlsx");
XLSX.writeFile(wbQ, qPath);
console.log("Generated:", qPath);

// 2. Template NIK Operator
const wbOp = XLSX.utils.book_new();
const wsOp = XLSX.utils.aoa_to_sheet([
  ["NIK", "Nama", "Departemen", "Jabatan"],
  ...DUMMY_OPERATORS.map((o) => [o.nik, o.nama, o.departemen, "Operator"]),
]);
wsOp["!cols"] = [{ wch: 18 }, { wch: 28 }, { wch: 24 }, { wch: 18 }];
XLSX.utils.book_append_sheet(wbOp, wsOp, "Template NIK");

const wsOpGuide = XLSX.utils.aoa_to_sheet([
  ["PETUNJUK PENGISIAN TEMPLATE DATABASE NIK OPERATOR"],
  [""],
  ["1. Kolom 'NIK' (atau 'NIP') wajib diisi dan unik. Format sel sebaiknya TEXT agar nol di depan (mis. 004492) tidak hilang."],
  ["2. Kolom 'Nama', 'Departemen', dan 'Jabatan' opsional, namun disarankan diisi."],
  ["3. 5 baris contoh adalah NIK dummy (OP001-OP005). Ganti dengan data NIK operator real Anda."],
]);
wsOpGuide["!cols"] = [{ wch: 92 }];
XLSX.utils.book_append_sheet(wbOp, wsOpGuide, "Petunjuk");

const opPath = path.join(outDir, "template-nik-operator.xlsx");
XLSX.writeFile(wbOp, opPath);
console.log("Generated:", opPath);
