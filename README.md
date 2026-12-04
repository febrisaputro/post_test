# Kuisioner Operator

Aplikasi kuisioner pilihan ganda (A–D) untuk operator dengan verifikasi NIK terdaftar, penyimpanan hasil ke **Supabase**, upload pertanyaan & database NIK berbasis **Excel (.xlsx)**, serta siap deploy ke **Vercel**.

> Untuk AI Agent yang melanjutkan project ini, baca **[PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md)** terlebih dahulu (tidak perlu scan seluruh repo).

---

## Fitur Utama

1. **Halaman Operator (`/`)**:
   - Masuk menggunakan **NIK** (hanya NIK terdaftar di database yang diizinkan masuk).
   - Menampilkan daftar pertanyaan pilihan ganda (A–D) dengan indikator progres pengisian.
   - Validasi & penilaian dilakukan di server, hasil langsung tersimpan ke database Supabase.
   - Setelah submit, langsung menampilkan skor serta rincian tiap soal (**Benar / Salah** beserta **Jawaban yang Benar**).
2. **Halaman Admin (`/admin`)**:
   - Login menggunakan `ADMIN_PASSWORD`.
   - **Upload Pertanyaan Excel** (otomatis **menimpa** pertanyaan aktif sebelumnya secara atomik; histori jawaban lama tetap aman).
   - **Upload Database NIK Excel** (pilih mode *Tambah/Perbarui* atau *Timpa Semua*).
   - **Download Template Excel** langsung dari panel Admin (atau gunakan file di folder `templates/`).
   - **Rekap Hasil & Export Excel** beserta detail jawaban per operator.

---

## Panduan Setup Supabase

1. Buat project baru di [Supabase](https://supabase.com/).
2. Buka menu **SQL Editor** → **New Query**.
3. Salin seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
   - Script ini akan membuat 4 tabel (`operators`, `questions`, `submissions`, `submission_answers`), 2 fungsi RPC atomik, mengaktifkan RLS, dan mengisi **5 NIK dummy (`OP001`–`OP005`)** serta **5 pertanyaan dummy**.
4. Buka **Project Settings** → **API**, lalu catat:
   - **Project URL** → untuk `NEXT_PUBLIC_SUPABASE_URL`
   - **service_role secret key** → untuk `SUPABASE_SERVICE_ROLE_KEY`

---

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env.local` dan isi kredensial Supabase + password admin:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   ADMIN_PASSWORD=ganti-password-admin-anda
   ADMIN_SESSION_SECRET=string-acak-panjang-minimal-32-karakter
   ```
2. Install dependency dan jalankan dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Buka:
   - Halaman Operator: `http://localhost:3000` (coba login dengan NIK dummy `OP001`)
   - Halaman Admin: `http://localhost:3000/admin` (login dengan `ADMIN_PASSWORD`)

---

## Panduan Deploy ke Vercel

1. Push folder project ini ke repository GitHub/GitLab/Bitbucket Anda.
2. Buka [Vercel](https://vercel.com/) → **Add New Project** → pilih repository tersebut.
3. Pada bagian **Environment Variables**, tambahkan 4 variabel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSWORD`
   - `ADMIN_SESSION_SECRET`
4. Klik **Deploy**. Selesai!

---

## Template Excel

Dua file template siap pakai sudah tersedia di folder `templates/`:
- `templates/template-pertanyaan-kuisioner.xlsx` — kolom: `No`, `Fokus Section`, `Pertanyaan`, `Pilihan A`, `Pilihan B`, `Pilihan C`, `Pilihan D`, `Jawaban Benar` (`A`/`B`/`C`/`D`/`SURVEI`).
- `templates/template-nik-operator.xlsx` — kolom: `NIK`, `Nama`, `Departemen`, `Jabatan`.

Untuk men-generate ulang kedua template dari kode:
```bash
npm run generate-templates
```
