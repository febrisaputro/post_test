import * as XLSX from "xlsx";
import type {
  CorrectAnswerValue,
  DepartmentReportSummary,
  SubmissionSummary,
  UnsubmittedOperator,
} from "@/types/quiz";
import {
  DUMMY_OPERATORS,
  DUMMY_QUESTIONS,
  type DummyOperatorRow,
  type DummyQuestionRow,
} from "./dummy-data";

export interface ParsedQuestionRow {
  order_no: number;
  focus_section: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: CorrectAnswerValue;
}

export interface ParsedOperatorRow {
  nik: string;
  nama: string;
  departemen: string;
  jabatan: string;
}

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function getCellValue(
  row: Record<string, unknown>,
  aliases: string[]
): string {
  const entries = Object.entries(row);
  for (const [key, value] of entries) {
    const normalized = normalizeHeader(key);
    if (aliases.includes(normalized)) {
      if (value === null || value === undefined) return "";
      return String(value).trim();
    }
  }
  return "";
}

/**
 * Parse file Excel pertanyaan sesuai template khusus.
 * Kolom wajib: Fokus Section, Pertanyaan, Pilihan A, Pilihan B, Pilihan C, Pilihan D, Jawaban Benar (A/B/C/D).
 * Kolom opsional: No.
 */
export function parseQuestionsExcel(buffer: Buffer): {
  rows: ParsedQuestionRow[];
  errors: string[];
} {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { rows: [], errors: ["File Excel tidak memiliki sheet."] };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });

  if (rawRows.length === 0) {
    return {
      rows: [],
      errors: [
        "Sheet pertama kosong. Pastikan baris data terisi di bawah baris header.",
      ],
    };
  }

  const parsed: Omit<ParsedQuestionRow, "order_no">[] = [];
  const errors: string[] = [];

  rawRows.forEach((rawRow, index) => {
    const excelRowNum = index + 2; // baris 1 = header

    const focusSection = getCellValue(rawRow, [
      "fokussection",
      "focussection",
      "section",
      "fokus",
      "focus",
      "bagian",
      "kategori",
      "topik",
      "category",
      "topic",
    ]).replace(/\s+/g, " ");
    const questionText = getCellValue(rawRow, [
      "pertanyaan",
      "soal",
      "question",
      "questiontext",
    ]);
    const optionA = getCellValue(rawRow, [
      "pilihana",
      "a",
      "opsia",
      "optiona",
      "jawabana",
    ]);
    const optionB = getCellValue(rawRow, [
      "pilihanb",
      "b",
      "opsib",
      "optionb",
      "jawabanb",
    ]);
    const optionC = getCellValue(rawRow, [
      "pilihanc",
      "c",
      "opsic",
      "optionc",
      "jawabanc",
    ]);
    const optionD = getCellValue(rawRow, [
      "pilihand",
      "d",
      "opsid",
      "optiond",
      "jawaband",
    ]);
    const rawAnswer = getCellValue(rawRow, [
      "jawabanbenar",
      "kuncijawaban",
      "kunci",
      "jawaban",
      "correctanswer",
      "answer",
    ])
      .toUpperCase()
      .trim();

    // Lewati baris yang benar-benar kosong
    if (
      !focusSection &&
      !questionText &&
      !optionA &&
      !optionB &&
      !optionC &&
      !optionD &&
      !rawAnswer
    ) {
      return;
    }

    const rowErrors: string[] = [];
    if (!focusSection) rowErrors.push("Fokus Section kosong");
    if (!questionText) rowErrors.push("Pertanyaan kosong");
    if (!optionA) rowErrors.push("Pilihan A kosong");
    if (!optionB) rowErrors.push("Pilihan B kosong");
    if (!optionC) rowErrors.push("Pilihan C kosong");
    if (!optionD) rowErrors.push("Pilihan D kosong");

    // Toleransi format seperti "Pilihan B", "B.", atau "SURVEI"/"SURVEY" (semua jawaban benar)
    let cleanAnswer = rawAnswer
      .replace(/^PILIHAN\s*/i, "")
      .replace(/\.$/, "")
      .trim();
    if (cleanAnswer === "SURVEY") {
      cleanAnswer = "SURVEI";
    }
    if (!["A", "B", "C", "D", "SURVEI"].includes(cleanAnswer)) {
      rowErrors.push(
        `Jawaban Benar "${rawAnswer || "(kosong)"}" tidak valid (harus A, B, C, D, atau SURVEI)`
      );
      cleanAnswer = "";
    }

    if (rowErrors.length > 0) {
      errors.push(`Baris ${excelRowNum}: ${rowErrors.join("; ")}`);
      return;
    }

    parsed.push({
      focus_section: focusSection,
      question_text: questionText,
      option_a: optionA,
      option_b: optionB,
      option_c: optionC,
      option_d: optionD,
      correct_answer: cleanAnswer as CorrectAnswerValue,
    });
  });

  if (parsed.length === 0 && errors.length === 0) {
    errors.push(
      "Tidak ada baris pertanyaan valid yang ditemukan. Gunakan template Excel resmi."
    );
  }

  // Kelompokkan berdasarkan Fokus Section (pertahankan urutan kemunculan pertama)
  // agar nomor urut pertanyaan (order_no) selalu berurutan rapi di dalam tiap section
  const sectionBuckets = new Map<
    string,
    { label: string; items: Omit<ParsedQuestionRow, "order_no">[] }
  >();
  for (const item of parsed) {
    const key = item.focus_section.toLowerCase();
    const bucket = sectionBuckets.get(key);
    if (bucket) {
      bucket.items.push({ ...item, focus_section: bucket.label });
    } else {
      sectionBuckets.set(key, { label: item.focus_section, items: [item] });
    }
  }

  const orderedRows: ParsedQuestionRow[] = [];
  for (const bucket of sectionBuckets.values()) {
    for (const item of bucket.items) {
      orderedRows.push({
        order_no: orderedRows.length + 1,
        ...item,
      });
    }
  }

  return { rows: orderedRows, errors };
}

/**
 * Parse file Excel Database NIK Operator.
 * Kolom wajib: NIK.
 * Kolom opsional: Nama, Departemen.
 */
const NIK_ALIASES = [
  "nik",
  "nip",
  "nomorindukkaryawan",
  "nomorindukpegawai",
  "idkaryawan",
  "employeeid",
  "badge",
];
const NAMA_ALIASES = ["nama", "namaoperator", "namakaryawan", "name"];
const DEPT_ALIASES = [
  "departemen",
  "departement",
  "department",
  "dept",
  "bagian",
  "line",
  "unit",
];
const JABATAN_ALIASES = ["jabatan", "posisi", "position", "title"];

/**
 * Parse file Excel Database NIK Operator.
 * - Otomatis memilih sheet pertama yang memiliki kolom NIK/NIP di baris header.
 * - Kolom wajib: NIK (alias: NIP). Opsional: Nama, Departemen/Departement, Jabatan.
 * - NIK dibaca sebagai teks terformat (raw:false) agar nol di depan (mis. 004492) tidak hilang.
 * - Baris tanpa NIK atau NIK "-" dilewati sebagai peringatan (warnings), tidak menggagalkan upload.
 */
export function parseOperatorsExcel(buffer: Buffer): {
  rows: ParsedOperatorRow[];
  errors: string[];
  warnings: string[];
  sheetName: string;
} {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  if (workbook.SheetNames.length === 0) {
    return {
      rows: [],
      errors: ["File Excel tidak memiliki sheet."],
      warnings: [],
      sheetName: "",
    };
  }

  // Cari sheet yang header baris 1-nya mengandung kolom NIK/NIP
  let sheetName = workbook.SheetNames[0];
  for (const name of workbook.SheetNames) {
    const headerRow = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets[name],
      { header: 1, defval: "", range: 0 }
    )[0];
    if (
      Array.isArray(headerRow) &&
      headerRow.some((h) => NIK_ALIASES.includes(normalizeHeader(String(h))))
    ) {
      sheetName = name;
      break;
    }
  }

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });

  if (rawRows.length === 0) {
    return {
      rows: [],
      errors: [
        `Sheet "${sheetName}" kosong. Pastikan data NIK terisi di bawah baris header.`,
      ],
      warnings: [],
      sheetName,
    };
  }

  const seenNik = new Map<string, ParsedOperatorRow>();
  const warnings: string[] = [];
  const errors: string[] = [];
  let duplicateCount = 0;

  rawRows.forEach((rawRow, index) => {
    const excelRowNum = index + 2;
    const rawNik = getCellValue(rawRow, NIK_ALIASES);
    const nama = getCellValue(rawRow, NAMA_ALIASES).replace(/\s+/g, " ");
    const departemen = getCellValue(rawRow, DEPT_ALIASES).replace(/\s+/g, " ");
    const jabatan = getCellValue(rawRow, JABATAN_ALIASES).replace(/\s+/g, " ");

    if (!rawNik && !nama && !departemen) {
      return;
    }

    const nik = rawNik.replace(/\s+/g, "").toUpperCase();
    if (!nik || nik === "-") {
      warnings.push(
        `Baris ${excelRowNum}: NIK kosong/"-"${nama ? ` (${nama})` : ""} — dilewati`
      );
      return;
    }

    if (seenNik.has(nik)) duplicateCount += 1;
    // Jika ada NIK duplikat di file yang sama, ambil baris terakhir
    seenNik.set(nik, { nik, nama, departemen, jabatan });
  });

  if (duplicateCount > 0) {
    warnings.push(
      `${duplicateCount} NIK duplikat ditemukan di file — dipakai baris terakhir.`
    );
  }

  const rows = Array.from(seenNik.values());
  if (rows.length === 0) {
    errors.push(
      "Tidak ada data NIK valid ditemukan. Pastikan terdapat kolom header 'NIK' atau 'NIP'."
    );
  }

  return { rows, errors, warnings, sheetName };
}

/** Generate buffer .xlsx untuk Template Pertanyaan (berisi 5 soal dummy + sheet Petunjuk) */
export function buildQuestionsTemplateWorkbook(
  sampleRows: DummyQuestionRow[] = DUMMY_QUESTIONS
): Buffer {
  const wb = XLSX.utils.book_new();

  const headerAndRows = [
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
    ...sampleRows.map((q) => [
      q.order_no,
      q.focus_section,
      q.question_text,
      q.option_a,
      q.option_b,
      q.option_c,
      q.option_d,
      q.correct_answer,
    ]),
  ];

  const wsData = XLSX.utils.aoa_to_sheet(headerAndRows);
  wsData["!cols"] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 56 },
    { wch: 36 },
    { wch: 36 },
    { wch: 36 },
    { wch: 36 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsData, "Template Pertanyaan");

  const wsGuide = XLSX.utils.aoa_to_sheet([
    ["PETUNJUK PENGISIAN TEMPLATE PERTANYAAN KUISIONER OPERATOR"],
    [""],
    ["1. Jangan mengubah nama kolom header pada baris ke-1 di sheet 'Template Pertanyaan'."],
    ["2. Kolom wajib diisi: Fokus Section, Pertanyaan, Pilihan A, Pilihan B, Pilihan C, Pilihan D, Jawaban Benar."],
    ["3. Kolom 'Fokus Section' digunakan untuk mengelompokkan pertanyaan per topik/bagian (mis. K3 & Keselamatan Kerja, Kualitas & Standar Produk, 5R, SOP)."],
    ["   Pertanyaan dengan nama Fokus Section yang sama akan otomatis dikelompokkan dalam 1 bagian dan dihitung skor per section-nya."],
    ["4. Kolom 'Jawaban Benar' berisi huruf A, B, C, D, atau 'SURVEI' (khusus pertanyaan survei — semua pilihan jawaban dianggap benar)."],
    ["5. 5 baris yang ada di sheet pertama adalah contoh (dummy). Hapus atau timpa dengan pertanyaan real Anda."],
    ["6. PERHATIAN: Setiap kali file ini di-upload di halaman Admin, seluruh pertanyaan aktif sebelumnya akan DITIMPA (diganti) dengan isi file baru ini."],
    ["7. Riwayat hasil submit operator sebelumnya tetap aman tersimpan di database."],
  ]);
  wsGuide["!cols"] = [{ wch: 105 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, "Petunjuk");

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

/** Generate buffer .xlsx untuk Template Database NIK Operator */
export function buildOperatorsTemplateWorkbook(
  sampleRows: DummyOperatorRow[] = DUMMY_OPERATORS
): Buffer {
  const wb = XLSX.utils.book_new();

  const headerAndRows = [
    ["NIK", "Nama", "Departemen", "Jabatan"],
    ...sampleRows.map((op) => [op.nik, op.nama, op.departemen, "Operator"]),
  ];

  const wsData = XLSX.utils.aoa_to_sheet(headerAndRows);
  wsData["!cols"] = [{ wch: 18 }, { wch: 28 }, { wch: 24 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsData, "Template NIK");

  const wsGuide = XLSX.utils.aoa_to_sheet([
    ["PETUNJUK PENGISIAN TEMPLATE DATABASE NIK OPERATOR"],
    [""],
    ["1. Kolom 'NIK' (atau 'NIP') wajib diisi dan unik. Format sel sebaiknya TEXT agar nol di depan (mis. 004492) tidak hilang."],
    ["2. Kolom 'Nama', 'Departemen', dan 'Jabatan' bersifat opsional, namun disarankan diisi agar tampil saat login dan pada rekap hasil."],
    ["3. 5 baris pada sheet pertama adalah data contoh (dummy). Hapus atau timpa dengan daftar NIK operator real Anda."],
    ["4. Di halaman Admin, Anda dapat memilih mode 'Tambah/Perbarui (Upsert)' atau 'Timpa Semua (Replace)' saat upload."],
    ["5. File boleh berisi beberapa sheet; sistem otomatis memakai sheet pertama yang memiliki kolom NIK/NIP."],
  ]);
  wsGuide["!cols"] = [{ wch: 95 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, "Petunjuk");

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

/** Export rekap hasil kuisioner ke buffer .xlsx */
export function buildResultsExportWorkbook(
  submissions: Array<{
    nik: string;
    operator_name: string;
    departemen: string;
    correct_count: number;
    wrong_count: number;
    total_questions: number;
    score_percent: number;
    submitted_at: string;
  }>
): Buffer {
  const wb = XLSX.utils.book_new();
  const rows = [
    [
      "No",
      "Waktu Submit",
      "NIK",
      "Nama Operator",
      "Departemen",
      "Benar",
      "Salah",
      "Total Soal",
      "Skor (%)",
    ],
    ...submissions.map((s, idx) => [
      idx + 1,
      new Date(s.submitted_at).toLocaleString("id-ID", {
        timeZone: "Asia/Jakarta",
      }),
      s.nik,
      s.operator_name || "-",
      s.departemen || "-",
      s.correct_count,
      s.wrong_count,
      s.total_questions,
      Number(s.score_percent),
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 16 },
    { wch: 26 },
    { wch: 22 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Rekap Hasil");

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export type ReportExportScope = "all" | "submissions" | "unsubmitted";

/**
 * Export laporan dinamis ke buffer .xlsx (multi-sheet):
 * - scope "all": Hasil Kuisioner + Rekap per Departemen + Belum Isi
 * - scope "submissions": hanya Hasil Kuisioner (sesuai filter aktif)
 * - scope "unsubmitted": Belum Isi + Rekap per Departemen (sesuai filter aktif)
 */
export function buildReportExportWorkbook(params: {
  scope: ReportExportScope;
  submissions: SubmissionSummary[];
  departmentSummary: DepartmentReportSummary[];
  unsubmittedOperators: UnsubmittedOperator[];
}): Buffer {
  const wb = XLSX.utils.book_new();
  const { scope, submissions, departmentSummary, unsubmittedOperators } = params;

  if (scope === "all" || scope === "submissions") {
    const subRows: (string | number)[][] = [
      [
        "No",
        "Waktu Submit",
        "NIK",
        "Nama Operator",
        "Departemen",
        "Jabatan",
        "Benar",
        "Salah",
        "Total Soal",
        "Skor (%)",
        "Keterangan",
      ],
      ...submissions.map((s, idx) => [
        idx + 1,
        new Date(s.submitted_at).toLocaleString("id-ID", {
          timeZone: "Asia/Jakarta",
        }),
        s.nik,
        s.operator_name || "-",
        s.departemen || "(Tanpa Departemen)",
        s.jabatan || "-",
        s.correct_count,
        s.wrong_count,
        s.total_questions,
        Number(s.score_percent),
        s.is_timeout ? "Auto-Submit (Waktu Habis)" : "Normal",
      ]),
    ];

    const wsSub = XLSX.utils.aoa_to_sheet(subRows);
    // Pastikan kolom NIK (kolom C / index 2) bertipe teks agar nol di depan tidak hilang
    for (let r = 1; r < subRows.length; r++) {
      const cellRef = XLSX.utils.encode_cell({ r, c: 2 });
      if (wsSub[cellRef]) {
        wsSub[cellRef].t = "s";
        wsSub[cellRef].z = "@";
      }
    }
    wsSub["!cols"] = [
      { wch: 6 },
      { wch: 22 },
      { wch: 14 },
      { wch: 28 },
      { wch: 24 },
      { wch: 20 },
      { wch: 9 },
      { wch: 9 },
      { wch: 11 },
      { wch: 11 },
      { wch: 26 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSub, "Hasil Kuisioner");
  }

  if (scope === "all" || scope === "unsubmitted") {
    const unsubRows: (string | number)[][] = [
      ["No", "Departemen", "NIK", "Nama Operator", "Jabatan", "Status"],
      ...unsubmittedOperators.map((op, idx) => [
        idx + 1,
        op.departemen || "(Tanpa Departemen)",
        op.nik,
        op.nama || "-",
        op.jabatan || "-",
        "Belum Mengisi",
      ]),
    ];

    const wsUnsub = XLSX.utils.aoa_to_sheet(unsubRows);
    for (let r = 1; r < unsubRows.length; r++) {
      const cellRef = XLSX.utils.encode_cell({ r, c: 2 });
      if (wsUnsub[cellRef]) {
        wsUnsub[cellRef].t = "s";
        wsUnsub[cellRef].z = "@";
      }
    }
    wsUnsub["!cols"] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 14 },
      { wch: 30 },
      { wch: 22 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, wsUnsub, "Belum Isi");

    const totalOp = departmentSummary.reduce(
      (sum, d) => sum + d.total_operator,
      0
    );
    const totalSudah = departmentSummary.reduce(
      (sum, d) => sum + d.sudah_isi,
      0
    );
    const totalBelum = totalOp - totalSudah;
    const totalPct =
      totalOp > 0 ? Number(((totalSudah / totalOp) * 100).toFixed(2)) : 0;

    const deptRows: (string | number)[][] = [
      [
        "No",
        "Departemen",
        "Total Operator",
        "Sudah Isi",
        "Belum Isi",
        "Persentase Isi (%)",
        "Rata-rata Skor (%)",
      ],
      ...departmentSummary.map((d, idx) => [
        idx + 1,
        d.departemen,
        d.total_operator,
        d.sudah_isi,
        d.belum_isi,
        d.persentase_isi,
        d.avg_score !== null ? d.avg_score : "-",
      ]),
      ["", "TOTAL", totalOp, totalSudah, totalBelum, totalPct, ""],
    ];

    const wsDept = XLSX.utils.aoa_to_sheet(deptRows);
    wsDept["!cols"] = [
      { wch: 6 },
      { wch: 26 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
      { wch: 18 },
      { wch: 18 },
    ];
    XLSX.utils.book_append_sheet(wb, wsDept, "Rekap Departemen");
  }

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}
