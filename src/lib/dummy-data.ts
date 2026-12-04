import type { AnswerOption } from "@/types/quiz";

export interface DummyQuestionRow {
  order_no: number;
  focus_section: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: AnswerOption;
}

export interface DummyOperatorRow {
  nik: string;
  nama: string;
  departemen: string;
}

export const DUMMY_QUESTIONS: DummyQuestionRow[] = [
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

export const DUMMY_OPERATORS: DummyOperatorRow[] = [
  { nik: "OP001", nama: "Budi Santoso", departemen: "Produksi Line A" },
  { nik: "OP002", nama: "Siti Aminah", departemen: "Produksi Line B" },
  { nik: "OP003", nama: "Agus Wijaya", departemen: "Quality Control" },
  { nik: "OP004", nama: "Dewi Lestari", departemen: "Packaging" },
  { nik: "OP005", nama: "Rudi Hartono", departemen: "Maintenance" },
];
