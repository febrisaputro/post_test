# PROJECT_CONTEXT.md — Acuan Tunggal Project Kuisioner Operator

> **⚡ INSTRUKSI WAJIB UNTUK AI AGENT (HEMAT TOKEN — BACA INI DULU)**
> 1. **JANGAN scan atau baca seluruh repository** sebelum mulai bekerja. File ini adalah *Single Source of Truth* untuk konsep, rancangan, struktur kode, skema database, kontrak API, dan titik progress terakhir.
> 2. Gunakan tabel **Peta File** di bawah untuk membuka **HANYA** 1–3 file yang relevan langsung dengan permintaan user saat ini.
> 3. Patuhi seluruh **Aturan Konsistensi & Invarian** agar gaya UI, keamanan, format Excel, dan struktur database tidak berubah antar sesi AI.
> 4. Setelah menyelesaikan perubahan di akhir sesi, **WAJIB perbarui** bagian **Log Percakapan & Keputusan** dan **Titik Progress Terakhir** di file ini.

---

## 1. Ringkasan Konsep & Alur Bisnis

**Tujuan Aplikasi:** Sistem kuisioner pilihan ganda (A–D) untuk operator produksi/lapangan yang di-deploy ke **Vercel** dengan database **Supabase (PostgreSQL)**.

### Alur Pengisian Operator (`/`)
1. **Login NIK:** Operator memasukkan NIK. Sistem memvalidasi ke tabel `operators` (`is_active = true`). Hanya NIK terdaftar yang dapat masuk. Input otomatis di-`trim()` dan `UPPERCASE`.
2. **Tampil Pertanyaan & Timer 20 Menit (Sticky di Paling Atas):** Mulai dari login berhasil, sistem menjalankan hitung mundur **20 menit** dalam bar `sticky top-0` di bagian paling atas halaman agar selalu terlihat saat operator scroll ke bawah. Menampilkan seluruh pertanyaan aktif (`questions`) berurutan (`order_no ASC`) dalam 1 halaman yang **dikelompokkan berdasarkan `focus_section`** beserta pilihan ganda A–D. **Kunci jawaban (`correct_answer`) TIDAK dikirim ke browser.**
3. **Submit Jawaban (Manual & Auto-Submit Timeout):** Operator yang submit manual sebelum 20 menit wajib menjawab semua pertanyaan. Jika waktu 20 menit habis, sistem otomatis melakukan **auto-submit** dan menyimpan data; sisa pertanyaan yang tidak terjawab disimpan dengan `selected_answer = NULL` dan **dihitung salah** (`is_correct = false`).
4. **Simpan ke Database:** Server melakukan penilaian (*grading*), lalu menyimpan header ke `submissions` (termasuk flag `is_timeout`) dan snapshot rincian tiap soal (termasuk `focus_section`) ke `submission_answers`.
5. **Tampil Hasil, Skor per Fokus Section & Kunci Jawaban:** Langsung menampilkan skor total (jumlah benar, salah, info tidak terjawab bila timeout, persentase), **ringkasan skor per Fokus Section**, serta rincian tiap pertanyaan yang dikelompokkan per section: status **BENAR/SALAH/TIDAK DIJAWAB**, jawaban yang dipilih operator, dan **jawaban yang benar (huruf A–D beserta teks pilihannya)**.

### Alur Admin (`/admin`)
- Dilindungi login password berbasis `ADMIN_PASSWORD` + signed HTTP-only cookie (`kuisioner_admin_session`).
- **Upload Pertanyaan (Mode Timpa / Overwrite):** Upload file `.xlsx` sesuai template khusus. Setiap upload valid akan **menimpa 100% pertanyaan aktif sebelumnya** secara atomik via RPC `replace_all_questions`. Jika format Excel salah, data lama **tidak berubah**. Riwayat jawaban lama tetap utuh karena `submission_answers` menyimpan snapshot teks soal & pilihan.
- **Upload Database NIK:** Upload file `.xlsx` daftar NIK operator dengan pilihan mode **Upsert** (tambah/update, default) atau **Replace** (timpa semua via RPC `replace_all_operators`).
- **Download Template Excel:** Tersedia tombol download langsung di UI Admin maupun file fisik di folder `templates/`.
- **Rekap Hasil & Export:** Melihat daftar submit terbaru, modal detail jawaban per operator, dan export rekap ke `.xlsx`.

---

## 2. Tech Stack & Deployment Target

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`) + `lucide-react`
- **Excel Processing:** `xlsx` (SheetJS) — dipakai di server (parsing upload & generate template/export)
- **Database:** Supabase PostgreSQL (`@supabase/supabase-js` khusus server via Service Role Key)
- **Hosting:** Vercel (zero-config Next.js)

### Environment Variables Wajib (`.env.local` & Vercel Settings)
| Variable | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | URL Project Supabase (`https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya | Service Role Key Supabase (**SERVER ONLY**, jangan pernah pakai `NEXT_PUBLIC_`) |
| `ADMIN_PASSWORD` | Ya | Password login `/admin` (fallback lokal: `admin123`, wajib ganti di production) |
| `ADMIN_SESSION_SECRET` | Disarankan | Secret min. 32 karakter acak untuk HMAC-SHA256 cookie admin |

---

## 3. Peta File (Buka Hanya File yang Relevan)

| Path | Tanggung Jawab |
|---|---|
| `PROJECT_CONTEXT.md` | **File ini.** Acuan tunggal & checkpoint progress untuk semua AI agent. |
| `README.md` | Panduan setup Supabase, environment lokal, dan deploy Vercel untuk user. |
| `.env.example` | Contoh daftar environment variables. |
| `supabase/schema.sql` | Skema 4 tabel, 2 RPC atomik, RLS lockdown, dan seed 5 NIK + 5 soal dummy. |
| `templates/template-pertanyaan-kuisioner.xlsx` | Template Excel siap pakai untuk upload pertanyaan (berisi 5 soal dummy + sheet Petunjuk). |
| `templates/template-nik-operator.xlsx` | Template Excel siap pakai untuk upload database NIK (berisi 5 NIK dummy + sheet Petunjuk). |
| `scripts/generate-templates.mjs` | Script generator untuk membuat ulang 2 file `.xlsx` di folder `templates/`. |
| `scripts/process-nik.mjs` | Olah Excel NIK format HR → `data/nik-operator-clean.xlsx` + `data/seed-operators.sql`. Pakai: `node scripts/process-nik.mjs "file.xlsx"`. |
| `data/` *(gitignored)* | Hasil olahan data NIK real (data pribadi karyawan). **Jangan di-commit.** |
| `src/types/quiz.ts` | Definisi tipe TypeScript bersama (`PublicQuestion`, `AdminQuestion`, `SubmissionResult`, dll). |
| `src/lib/dummy-data.ts` | Sumber data 5 pertanyaan dummy & 5 NIK dummy (`OP001`–`OP005`). |
| `src/lib/supabase-admin.ts` | Singleton Supabase client server-only menggunakan `SUPABASE_SERVICE_ROLE_KEY`. |
| `src/lib/admin-auth.ts` | Verifikasi password (`timingSafeEqual`) & HMAC-SHA256 HTTP-only session cookie admin. |
| `src/lib/excel.ts` | Parser upload Excel pertanyaan & NIK (dengan validasi per baris) + builder workbook template & export. |
| `src/app/layout.tsx` & `globals.css` | Root layout (`lang="id"`), metadata, dan setup Tailwind CSS v4 (system sans font agar build stabil offline). |
| `src/app/page.tsx` | Halaman utama Operator (render `OperatorQuizFlow`). |
| `src/components/OperatorQuizFlow.tsx` | UI lengkap 3-tahap Operator: Login NIK → Pengisian Soal A–D → Hasil & Kunci Jawaban. |
| `src/app/admin/page.tsx` | Halaman Admin (render `AdminDashboard`). |
| `src/components/AdminDashboard.tsx` | UI Admin: Login Admin + 3 Tab (Upload Pertanyaan, Database NIK, Rekap Hasil + Modal Detail). |
| `src/app/report/page.tsx` | Halaman Report khusus (render `ReportDashboard`). |
| `src/components/ReportDashboard.tsx` | UI Report: Filter dinamis (departemen, NIK, nama, skor), Export Excel (lengkap/terfilter/belum isi), Rekap per Departemen, & Daftar Belum Isi per Departemen. |
| `src/app/api/admin/report/route.ts` | `GET` data report lengkap (paginated fetch >1.000 baris), rekap per departemen, daftar belum isi, dan `?export=xlsx` terfilter (multi-sheet). |
| `src/app/api/quiz/verify-nik/route.ts` | `POST` verifikasi NIK terdaftar & kembalikan daftar soal tanpa `correct_answer`. |
| `src/app/api/quiz/submit/route.ts` | `POST` validasi jawaban, grading di server, simpan ke DB, kembalikan skor + kunci jawaban. |
| `src/app/api/admin/auth/route.ts` | `GET`/`POST`/`DELETE` cek sesi, login, dan logout admin. |
| `src/app/api/admin/questions/route.ts` | `GET` daftar pertanyaan aktif beserta kunci jawaban (khusus admin). |
| `src/app/api/admin/questions/upload/route.ts` | `POST` upload Excel pertanyaan & timpa atomik via `replace_all_questions`. |
| `src/app/api/admin/operators/route.ts` | `GET` daftar NIK operator terdaftar (khusus admin). |
| `src/app/api/admin/operators/upload/route.ts` | `POST` upload Excel NIK (mode `upsert` atau `replace`). |
| `src/app/api/admin/results/route.ts` | `GET` daftar 500 submission terakhir, `?id=...` detail 1 submission, atau `?export=xlsx`. |
| `src/app/api/admin/templates/[type]/route.ts` | `GET` download dinamis template `.xlsx` (`type=questions` atau `type=operators`). |

---

## 4. Skema Database Supabase (`supabase/schema.sql`)

Seluruh tabel mengaktifkan **Row Level Security (RLS)** tanpa policy publik (`anon`/`authenticated` tidak bisa akses langsung; semua query lewat API route server memakai `service_role`).

1. **`public.operators`**
   - `id uuid PK`, `nik text UNIQUE NOT NULL`, `nama text DEFAULT ''`, `departemen text DEFAULT ''`, `jabatan text DEFAULT ''` *(ditambah via `alter table ... add column if not exists`)*, `is_active boolean DEFAULT true`, `created_at timestamptz`, `updated_at timestamptz`.
2. **`public.questions`** *(soal aktif; ditimpa penuh setiap upload Excel)*
   - `id uuid PK`, `order_no integer NOT NULL`, `focus_section text NOT NULL DEFAULT 'Umum'` *(ditambah via `alter table ... add column if not exists`)*, `question_text text NOT NULL`, `option_a text NOT NULL`, `option_b text NOT NULL`, `option_c text NOT NULL`, `option_d text NOT NULL`, `correct_answer text CHECK IN ('A','B','C','D')`, `created_at timestamptz`.
3. **`public.submissions`**
   - `id uuid PK`, `operator_id uuid FK->operators(id) ON DELETE SET NULL`, `nik text NOT NULL`, `operator_name text`, `departemen text`, `total_questions integer`, `correct_count integer`, `wrong_count integer`, `score_percent numeric(5,2)`, `is_timeout boolean DEFAULT false`, `submitted_at timestamptz`.
4. **`public.submission_answers`** *(snapshot permanen agar histori aman saat `questions` ditimpa)*
   - `id uuid PK`, `submission_id uuid FK->submissions(id) ON DELETE CASCADE`, `question_id uuid FK->questions(id) ON DELETE SET NULL`, `order_no integer`, `focus_section text NOT NULL DEFAULT 'Umum'` *(ditambah via `alter table ... add column if not exists`)*, `question_text text`, `option_a..d text`, `selected_answer text NULL CHECK (selected_answer IS NULL OR selected_answer IN ('A','B','C','D'))`, `correct_answer text`, `is_correct boolean`.

### RPC Atomik (PostgreSQL `security definer`, hanya granted ke `service_role`)
- `replace_all_questions(p_questions jsonb) returns integer` — `DELETE FROM questions` lalu `INSERT` semua soal baru dalam 1 transaksi.
- `replace_all_operators(p_operators jsonb) returns integer` — `DELETE FROM operators` lalu `INSERT` semua NIK baru dalam 1 transaksi.

---

## 5. Kontrak API Ringkas

| Endpoint | Method | Auth | Input | Output Utama |
|---|---|---|---|---|
| `/api/quiz/verify-nik` | POST | Publik | `{ nik }` | `{ operator, questions: PublicQuestion[] }` (tanpa `correct_answer`) |
| `/api/quiz/submit` | POST | Publik | `{ nik, answers: { [qId]: 'A'..'D' } }` | `SubmissionResult` (skor total + `section_scores[]` + `details[]` berisi `focus_section`, `selected_answer`, `correct_answer`, `is_correct`) |
| `/api/admin/auth` | GET/POST/DELETE | Cookie | POST: `{ password }` | `{ authenticated: boolean }` |
| `/api/admin/questions` | GET | Admin | - | `{ questions: AdminQuestion[] }` |
| `/api/admin/questions/upload` | POST | Admin | `FormData(file)` | `{ count, message, questions }` |
| `/api/admin/operators` | GET | Admin | - | `{ operators: OperatorRecord[] }` |
| `/api/admin/operators/upload` | POST | Admin | `FormData(file, mode: 'upsert'\|'replace')` | `{ count, mode, message, operators }` |
| `/api/admin/results` | GET | Admin | Optional `?id=` atau `?export=xlsx` | `{ submissions }` / `{ submission, details }` / file `.xlsx` |
| `/api/admin/templates/[type]` | GET | Admin | `type`: `questions` \| `operators` | Binary `.xlsx` attachment |

---

## 6. Format Template Excel Resmi

### A. Template Pertanyaan (`template-pertanyaan-kuisioner.xlsx`)
Header baris 1 (sheet pertama):
`No` (opsional) | `Fokus Section` (wajib) | `Pertanyaan` | `Pilihan A` | `Pilihan B` | `Pilihan C` | `Pilihan D` | `Jawaban Benar`
- `Fokus Section` menerima alias fleksibel (`Fokus Section`, `Section`, `Fokus`, `Bagian`, `Kategori`, `Topik`). Pertanyaan dengan `Fokus Section` yang sama (case-insensitive) otomatis dikelompokkan bersama dan diberi `order_no` berurutan di dalam section-nya.
- `Jawaban Benar` menerima `A`, `B`, `C`, `D`, atau `SURVEI` (case-insensitive, toleran `Pilihan B` / `B.` / `SURVEY`). Jika diisi `SURVEI`, seluruh pilihan jawaban (A–D) otomatis dianggap **BENAR** saat penilaian.
- Parser (`src/lib/excel.ts`) mencocokkan nama header secara fleksibel (abaikan spasi/tanda baca/kapitalisasi).
- Jika ada baris invalid, upload ditolak total (`400`) dengan pesan error spesifik per nomor baris Excel, dan soal lama tetap aman.

### B. Template Database NIK (`template-nik-operator.xlsx`)
Header baris 1:
`NIK` (wajib, alias `NIP`) | `Nama` | `Departemen` (alias `Departement`) | `Jabatan` — semua kecuali NIK opsional.
- Parser otomatis memilih **sheet pertama yang header-nya mengandung NIK/NIP** (file HR asli punya 2 sheet; sheet ke-2 "IN & OUT DAILY REPORT" diabaikan).
- NIK dibaca sebagai teks (`raw:false`) agar nol di depan tetap utuh (`004492`). NIK dinormalisasi `UPPERCASE`, spasi dihapus.
- Baris dengan NIK kosong/`-` dilewati sebagai *warning* (tidak menggagalkan upload). Duplikat → baris terakhir dipakai.
- Login operator toleran nol di depan: input numerik < 6 digit juga dicoba dengan `padStart(6,'0')` (`/api/quiz/verify-nik`).

### C. Data NIK Real (dari user, 2026-12-04)
- File sumber: `data_OP.xlsx` (sempat terkunci password; user mengirim ulang versi tanpa password).
- Sheet `DB SEWING & FINISHING`: kolom `No. | NIP | Nama | Departement | Jabatan | JK | Tgl. Masuk` — **1.180 NIK valid**, semua 6 digit, 0 duplikat, 0 kosong.
- Departemen: Sewing Line 1–23, Finishing 1, Central Line, Sewing Staff 1, Training. Jabatan mayoritas `Operator Jahit` (901), `Operator` (166), `Helper` (83), sisanya Supervisor/Chief/Staff.
- Cross-check sheet `IN & OUT DAILY REPORT` (update 26 Nov 2026): 0 karyawan OUT masih ada di DB (sudah bersih). 117 karyawan JOIN tidak ada di DB — mayoritas departemen lain (QC, Cutting, IE, Warehouse, dll.) di luar Sewing & Finishing; **tidak ditambahkan** (menunggu keputusan user).
- Hasil olahan: `data/nik-operator-clean.xlsx` (upload di `/admin`) & `data/seed-operators.sql` (alternatif via SQL Editor; menghapus NIK dummy OP001–OP005).

---

## 7. Standar Desain UI & Aturan Konsistensi (Invariants)

1. **Bahasa UI:** 100% Bahasa Indonesia yang jelas, ramah operator lapangan.
2. **Tema & Warna:** Light industrial clean — background `bg-slate-50`, kartu putih `bg-white border-slate-200 rounded-2xl`, aksen utama `blue-600` & `slate-900`, indikator Benar `emerald-600/50/200`, indikator Salah `rose-600/50/200`, peringatan Timpa `amber-50/200`.
3. **Mobile-First:** Kartu pilihan A–D harus besar dan mudah disentuh di HP/tablet operator.
4. **Invarian Keamanan & Integritas (JANGAN DILANGGAR):**
   - `correct_answer` tidak pernah dikirim ke client sebelum submit selesai.
   - `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server (`src/lib/supabase-admin.ts`).
   - Penilaian skor selalu dihitung di server (`/api/quiz/submit`), bukan di browser.
   - `submission_answers` selalu menyimpan snapshot teks soal & opsi agar histori tidak rusak ketika tabel `questions` ditimpa.
   - Jangan gunakan `next/font/google` yang membutuhkan fetch eksternal saat build agar build tetap stabil di environment offline/CI.

---

## 8. Data Dummy Bawaan (Siap Testing)

- **5 NIK Dummy:** `OP001` (Budi Santoso), `OP002` (Siti Aminah), `OP003` (Agus Wijaya), `OP004` (Dewi Lestari), `OP005` (Rudi Hartono).
- **5 Pertanyaan Dummy (Tema K3 & SOP Operator, 4 Fokus Section):**
  1. `[K3 & Keselamatan Kerja]` Langkah pertama sebelum menyalakan mesin produksi → Kunci: **B**
  2. `[K3 & Keselamatan Kerja]` Tindakan jika menemukan kabel terkelupas/bau terbakar → Kunci: **C**
  3. `[SOP & Administrasi Produksi]` Tujuan pengisian checksheet produksi secara akurat → Kunci: **A**
  4. `[5R & Budaya Kerja]` Arti utama prinsip 5R di area kerja → Kunci: **D**
  5. `[Kualitas & Standar Produk]` Tindakan saat menemukan produk cacat (defect) → Kunci: **B**

---

## 9. Log Percakapan & Keputusan Utama

### Sesi 1 (2026-12-04) — Inisialisasi & Build Lengkap MVP
- **Permintaan User:**
  - Buat kuisioner pilihan ganda untuk operator dengan flow: Login NIK terdaftar → Tampil soal pilihan ganda → Submit → Simpan ke DB → Tampil hasil Benar/Salah beserta kunci jawaban yang benar.
  - Database NIK nantinya diberikan dalam Excel → disiapkan fitur upload Excel NIK + template.
  - Upload pertanyaan via Excel dengan template khusus (Pertanyaan, Pilihan A–D, Jawaban Benar) yang **menimpa** data pertanyaan sebelumnya.
  - Disiapkan untuk Vercel + Supabase, dilengkapi 5 pertanyaan dummy.
  - Dibuat 1 file acuan project (`PROJECT_CONTEXT.md`) agar AI agent manapun bisa melanjutkan dengan konsisten & hemat token.
- **Keputusan Teknis:**
  - Memilih Next.js 15 App Router + Supabase + SheetJS (`xlsx`) agar single-repo dan deploy instan ke Vercel.
  - Menambahkan RPC PostgreSQL `replace_all_questions` agar proses overwrite pertanyaan 100% atomik.
  - Menggunakan snapshot soal di `submission_answers` agar histori submit lama tetap akurat walau soal baru di-upload.
  - Menyediakan Admin Panel (`/admin`) ber-password untuk upload soal, upload NIK, download template, dan lihat/export rekap hasil.
  - *Catatan keputusan terbuka:* Saat ini operator diperbolehkan mengisi lebih dari 1 kali (setiap submit tercatat dengan timestamp). Jika nanti user ingin membatasi 1x submit per NIK atau per periode/batch soal, cukup tambahkan pengecekan di `/api/quiz/verify-nik` & `/api/quiz/submit`.

### Sesi 2 (2026-12-04) — Proses Database NIK Real
- User mengirim `data_OP.xlsx` (percobaan pertama terenkripsi password → diminta kirim ulang tanpa password).
- Parser NIK diadaptasi ke format HR: alias `NIP`, `Departement`, kolom baru `Jabatan`, auto-pilih sheet, NIK sebagai teks, warning untuk NIK kosong/`-`.
- Tambah kolom `operators.jabatan` (schema + RPC `replace_all_operators` + upsert + tabel Admin).
- Login operator: placeholder `004492`, `inputMode="numeric"`, toleransi nol di depan.
- Dibuat `scripts/process-nik.mjs` → `data/` (gitignored) berisi Excel bersih + SQL seed 1.180 NIK.

### Sesi 3 (2026-12-04) — Tambah Fokus Section pada Susunan Pertanyaan
- **Permintaan User:** Ubah susunan pertanyaan dengan menambahkan **Fokus Section**, serta update rancangan, database, dan template upload pertanyaan.
- **Keputusan Desain (dikonfirmasi user):**
  - `Fokus Section` berfungsi sebagai pengelompokan / kategori topik soal (mis. K3 & Keselamatan Kerja, SOP & Administrasi Produksi, 5R & Budaya Kerja, Kualitas & Standar Produk). Semua operator menjawab seluruh soal dan melihat skor per section.
  - Tampilan halaman Operator mengelompokkan soal per `Fokus Section` dalam 1 halaman dengan header pembatas & progres per section.
- **Perubahan:**
  - Database (`supabase/schema.sql`): tambah kolom `focus_section` (default `'Umum'`) pada `questions` dan `submission_answers` (termasuk `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` idempotent), update RPC `replace_all_questions`, dan update 5 soal dummy.
  - Template & Parser (`src/lib/excel.ts`, `scripts/generate-templates.mjs`, `templates/template-pertanyaan-kuisioner.xlsx`): tambah kolom wajib `Fokus Section` setelah `No`, auto-grouping section saat upload agar `order_no` rapi per section.
  - API & UI (`verify-nik`, `submit`, `admin/questions`, `OperatorQuizFlow`, `AdminDashboard`): kirim `focus_section`, hitung `section_scores` di server, tampilkan header & progres per section saat pengerjaan, ringkasan skor per section pada hasil operator & modal detail admin.

### Sesi 4 (2026-12-04) — Batas Waktu 20 Menit (Sticky Countdown) & Auto-Submit Timeout
- **Permintaan User:** Batasi waktu pengisian kuisioner 20 menit sejak login operator, tampilkan timer hitung mundur sticky di bagian paling atas halaman agar tetap terlihat saat scroll ke bawah, dan auto-submit otomatis saat waktu habis (pertanyaan yang belum dijawab dihitung salah / tidak dihitung benar).
- **Perubahan:**
  - Database (`supabase/schema.sql`): tambah `submissions.is_timeout boolean default false` dan ubah `submission_answers.selected_answer` menjadi nullable (`NULL` untuk soal tidak terjawab saat timeout) beserta constraint-nya.
  - API (`src/app/api/quiz/submit/route.ts`, `src/app/api/admin/results/route.ts`): dukung flag `isTimeout`, izinkan jawaban kosong saat timeout (`selected_answer: null`, `is_correct: false`), kembalikan `is_timeout` & `unanswered_count`.
  - UI Operator (`src/components/OperatorQuizFlow.tsx`): bar countdown `sticky top-0 z-30` di paling atas (berbasis deadline wall-clock 20 menit sejak login, tetap akurat saat tab/layar sleep), warna dinamis (normal/warning ≤5 mnt/critical ≤1 mnt), auto-submit otomatis saat 00:00, serta tampilan hasil untuk soal `TIDAK DIJAWAB`.
  - UI Admin (`src/components/AdminDashboard.tsx`): badge `Waktu Habis (Auto-Submit)` di tabel rekap dan tampilan aman untuk `selected_answer = null` di modal detail.

### Sesi 5 (2026-12-04) — Halaman Report Dinamis, Export Excel & Monitoring Belum Isi per Departemen
- **Permintaan User:** Buat halaman khusus Report dengan: (1) filter dinamis berdasarkan departemen, NIK, nama, dan skor; (2) export ke Excel; (3) tampilan data siapa yang belum mengisi per departemen.
- **Perubahan:**
  - API (`src/app/api/admin/report/route.ts`): endpoint ber-auth admin yang mengambil **seluruh** operator aktif & submission dengan paginasi `.range()` (menghindari batas 1.000 baris PostgREST), menghitung rekap progres & rata-rata skor per departemen, daftar operator belum isi, serta mendukung `?export=xlsx` sesuai filter dinamis aktif (`scope=all|submissions|unsubmitted`).
  - Excel Builder (`src/lib/excel.ts`): tambah `buildReportExportWorkbook` (multi-sheet `Hasil Kuisioner`, `Belum Isi`, `Rekap Departemen` + format teks untuk NIK agar nol di depan utuh).
  - Halaman Report (`src/app/report/page.tsx`, `src/components/ReportDashboard.tsx`): KPI dinamis, filter real-time (Departemen, NIK, Nama, rentang/preset Skor, toggle submit terakhir per NIK), 3 tab (Hasil Kuisioner sortable + modal detail, Rekap per Departemen, Belum Isi per Departemen mode grup/tabel), dan tombol Export Excel di setiap tampilan.
  - Navigasi: tambah link `/report` pada header `/admin`, tab Rekap Hasil `/admin`, dan header halaman login `/`.

---

## 10. Titik Progress Terakhir (Last Progress Checkpoint)

**Status Saat Ini:** `DATABASE SUPABASE (PostTest-Project) 100% SIAP (4 TABEL + RLS + 2 RPC + 1.180 NIK REAL) — SIAP TEST LOKAL, UPLOAD SOAL REAL & DEPLOY VERCEL`

### Selesai (`[x]`)
- [x] Inisialisasi Next.js 15 + TypeScript + Tailwind CSS v4 + `@supabase/supabase-js` + `xlsx` + `lucide-react`.
- [x] Pembuatan skema Supabase lengkap (`supabase/schema.sql`) + RLS + RPC atomik + seed 5 NIK & 5 soal dummy.
- [x] Pembuatan seluruh API Route Operator (`/api/quiz/verify-nik`, `/api/quiz/submit`) dan Admin (`/api/admin/*`).
- [x] Pembuatan UI Operator (`/` — Login NIK, Pengisian Soal dikelompokkan per Fokus Section, Hasil & Skor per Fokus Section + Kunci Jawaban).
- [x] Pembuatan UI Admin (`/admin` — Login, Upload Pertanyaan mode Timpa dengan Fokus Section, Upload NIK mode Upsert/Replace, Rekap Hasil & Export Excel + rincian per section).
- [x] Pembuatan file fisik template Excel di `templates/template-pertanyaan-kuisioner.xlsx` (sudah termasuk kolom `Fokus Section`) & `templates/template-nik-operator.xlsx` (plus endpoint download langsung di Admin Panel).
- [x] Verifikasi TypeScript (`tsc --noEmit`), produksi build (`next build`), dan validasi pembacaan template Excel.
- [x] Pembuatan & pembaruan dokumen acuan `PROJECT_CONTEXT.md` dan panduan `README.md`.
- [x] Proses data NIK real (1.180 NIK Sewing & Finishing) → `data/nik-operator-clean.xlsx` + `data/seed-operators.sql`; parser NIK mendukung format HR asli.
- [x] Upload skema 4 tabel + index + RLS + 2 RPC atomik (`replace_all_questions`, `replace_all_operators`) + 5 soal dummy (4 Fokus Section) + **1.180 NIK real aktif** ke Supabase project `PostTest-Project` (`kgajtpoklapuggulwkic`); 5 NIK dummy dinonaktifkan (`is_active = false`).

### Langkah Berikutnya (Menunggu Aksi User / Sesi Berikutnya)
- [ ] Keputusan user: apakah 117 karyawan JOIN (dept. QC/Cutting/IE/Warehouse/dll.) juga perlu ikut kuisioner?
- [ ] User mengisi `.env.local` (untuk test lokal) atau langsung push repo ke GitHub & deploy ke Vercel dengan 4 Environment Variables.
- [ ] User mengisi/mengupload file Excel **Pertanyaan real** menggunakan `templates/template-pertanyaan-kuisioner.xlsx` lewat `/admin` → tab **Upload Pertanyaan** (otomatis menimpa 5 soal dummy).

### Backlog Opsional (Jika Diminta User Nanti)
- [ ] Batasi 1x pengisian per NIK (atau per versi/batch kuisioner).
- [ ] Tambah timer pengerjaan atau pengacakan urutan soal (*shuffle*).
- [ ] Tambah filter tanggal / departemen & grafik analisis soal tersulit di tab Rekap Hasil.
- [ ] Tambah tombol tambah/edit/hapus 1 NIK secara manual selain upload Excel.
