-- ============================================================================
-- Kuisioner Operator - Supabase PostgreSQL Schema & Initial Dummy Seed
-- Jalankan seluruh script ini di Supabase Dashboard > SQL Editor > New Query.
-- Script ini aman dijalankan ulang (idempotent).
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Tabel Master NIK Operator
create table if not exists public.operators (
  id uuid primary key default gen_random_uuid(),
  nik text not null unique,
  nama text not null default '',
  departemen text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_operators_nik on public.operators (nik);

-- Kolom tambahan (aman untuk database yang sudah dibuat sebelumnya)
alter table public.operators add column if not exists jabatan text not null default '';

-- 2. Tabel Pertanyaan Kuisioner (Aktif - ditimpa setiap upload Excel baru)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  order_no integer not null,
  focus_section text not null default 'Umum',
  question_text text not null,
  option_a text not null,
  option_b text not null,
  option_c text not null,
  option_d text not null,
  correct_answer text not null check (correct_answer in ('A', 'B', 'C', 'D', 'SURVEI')),
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_order_no on public.questions (order_no);

-- Kolom tambahan (aman untuk database yang sudah dibuat sebelumnya)
alter table public.questions add column if not exists focus_section text not null default 'Umum';
create index if not exists idx_questions_focus_section on public.questions (focus_section);
alter table public.questions drop constraint if exists questions_correct_answer_check;
alter table public.questions add constraint questions_correct_answer_check check (correct_answer in ('A', 'B', 'C', 'D', 'SURVEI'));

-- 3. Tabel Header Hasil Submit Kuisioner
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid references public.operators(id) on delete set null,
  nik text not null,
  operator_name text not null default '',
  departemen text not null default '',
  total_questions integer not null,
  correct_count integer not null,
  wrong_count integer not null,
  score_percent numeric(5, 2) not null,
  is_timeout boolean not null default false,
  submitted_at timestamptz not null default now()
);

create index if not exists idx_submissions_nik on public.submissions (nik);
create index if not exists idx_submissions_submitted_at on public.submissions (submitted_at desc);

-- Kolom tambahan (aman untuk database yang sudah dibuat sebelumnya)
alter table public.submissions add column if not exists is_timeout boolean not null default false;

-- 4. Tabel Detail Jawaban per Pertanyaan (Snapshot agar histori aman walau soal ditimpa)
create table if not exists public.submission_answers (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  question_id uuid references public.questions(id) on delete set null,
  order_no integer not null,
  focus_section text not null default 'Umum',
  question_text text not null,
  option_a text not null,
  option_b text not null,
  option_c text not null,
  option_d text not null,
  selected_answer text check (selected_answer is null or selected_answer in ('A', 'B', 'C', 'D')),
  correct_answer text not null check (correct_answer in ('A', 'B', 'C', 'D', 'SURVEI')),
  is_correct boolean not null
);

create index if not exists idx_submission_answers_submission_id on public.submission_answers (submission_id);

-- Kolom tambahan (aman untuk database yang sudah dibuat sebelumnya)
alter table public.submission_answers add column if not exists focus_section text not null default 'Umum';
alter table public.submission_answers alter column selected_answer drop not null;
alter table public.submission_answers drop constraint if exists submission_answers_selected_answer_check;
alter table public.submission_answers add constraint submission_answers_selected_answer_check check (selected_answer is null or selected_answer in ('A', 'B', 'C', 'D'));
alter table public.submission_answers drop constraint if exists submission_answers_correct_answer_check;
alter table public.submission_answers add constraint submission_answers_correct_answer_check check (correct_answer in ('A', 'B', 'C', 'D', 'SURVEI'));

-- 5. RPC Atomic: Timpa seluruh pertanyaan saat Admin upload Excel baru
create or replace function public.replace_all_questions(p_questions jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer := 0;
begin
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) = 0 then
    raise exception 'Daftar pertanyaan tidak boleh kosong';
  end if;

  delete from public.questions where true;

  insert into public.questions (
    order_no,
    focus_section,
    question_text,
    option_a,
    option_b,
    option_c,
    option_d,
    correct_answer
  )
  select
    coalesce((item->>'order_no')::integer, row_number() over ()),
    coalesce(nullif(trim(item->>'focus_section'), ''), 'Umum'),
    trim(item->>'question_text'),
    trim(item->>'option_a'),
    trim(item->>'option_b'),
    trim(item->>'option_c'),
    trim(item->>'option_d'),
    upper(trim(item->>'correct_answer'))
  from jsonb_array_elements(p_questions) as item;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

-- 6. RPC Atomic: Timpa seluruh NIK Operator (opsional, jika admin pilih mode Replace)
create or replace function public.replace_all_operators(p_operators jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer := 0;
begin
  if p_operators is null or jsonb_typeof(p_operators) <> 'array' or jsonb_array_length(p_operators) = 0 then
    raise exception 'Daftar NIK operator tidak boleh kosong';
  end if;

  delete from public.operators where true;

  insert into public.operators (nik, nama, departemen, jabatan, is_active)
  select
    upper(trim(item->>'nik')),
    coalesce(trim(item->>'nama'), ''),
    coalesce(trim(item->>'departemen'), ''),
    coalesce(trim(item->>'jabatan'), ''),
    true
  from jsonb_array_elements(p_operators) as item;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

-- 7. Row Level Security (RLS) & Hak Akses service_role
-- Kunci akses langsung dari browser (anon key). Seluruh akses dilakukan
-- lewat Next.js API Route di server menggunakan SUPABASE_SERVICE_ROLE_KEY.
alter table public.operators enable row level security;
alter table public.questions enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_answers enable row level security;

grant usage on schema public to service_role;
grant all privileges on table public.operators to service_role;
grant all privileges on table public.questions to service_role;
grant all privileges on table public.submissions to service_role;
grant all privileges on table public.submission_answers to service_role;
grant all privileges on all sequences in schema public to service_role;

revoke all on function public.replace_all_questions(jsonb) from public, anon, authenticated;
grant execute on function public.replace_all_questions(jsonb) to service_role;

revoke all on function public.replace_all_operators(jsonb) from public, anon, authenticated;
grant execute on function public.replace_all_operators(jsonb) to service_role;

-- 8. Seed 5 NIK Operator Dummy (untuk testing awal sebelum upload Excel NIK real)
insert into public.operators (nik, nama, departemen)
values
  ('OP001', 'Budi Santoso', 'Produksi Line A'),
  ('OP002', 'Siti Aminah', 'Produksi Line B'),
  ('OP003', 'Agus Wijaya', 'Quality Control'),
  ('OP004', 'Dewi Lestari', 'Packaging'),
  ('OP005', 'Rudi Hartono', 'Maintenance')
on conflict (nik) do nothing;

-- 9. Seed 5 Pertanyaan Dummy (hanya diisi jika tabel questions masih kosong)
do $$
begin
  if not exists (select 1 from public.questions) then
    insert into public.questions (order_no, focus_section, question_text, option_a, option_b, option_c, option_d, correct_answer)
    values
      (
        1,
        'K3 & Keselamatan Kerja',
        'Apa langkah pertama yang wajib dilakukan operator sebelum menyalakan mesin produksi?',
        'Langsung menekan tombol start agar target cepat tercapai',
        'Melakukan pemeriksaan kondisi mesin, area kerja, dan kelengkapan APD',
        'Menunggu rekan kerja menyalakan mesin terlebih dahulu',
        'Mematikan seluruh lampu indikator pada panel mesin',
        'B'
      ),
      (
        2,
        'K3 & Keselamatan Kerja',
        'Jika menemukan kabel mesin terkelupas atau bau terbakar saat beroperasi, tindakan yang paling tepat adalah?',
        'Tetap melanjutkan produksi hingga shift selesai',
        'Memperbaiki kabel sendiri tanpa mematikan sumber listrik',
        'Menekan tombol emergency stop, mengamankan area, dan segera melapor ke supervisor/maintenance',
        'Menutup bagian kabel yang terkelupas dengan lakban kertas',
        'C'
      ),
      (
        3,
        'SOP & Administrasi Produksi',
        'Mengapa pencatatan data produksi (checksheet) wajib diisi secara akurat setiap shift?',
        'Untuk memastikan ketertelusuran kualitas, memantau performa mesin, dan bahan evaluasi tim',
        'Hanya sebagai formalitas agar terlihat sibuk',
        'Agar operator bisa pulang lebih awal dari jadwal',
        'Supaya jumlah produk cacat tidak perlu dilaporkan',
        'A'
      ),
      (
        4,
        '5R & Budaya Kerja',
        'Apa arti utama dari prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin) di area kerja operator?',
        'Menumpuk semua peralatan di satu sudut mesin',
        'Membersihkan area kerja hanya saat ada audit manajemen',
        'Memindahkan barang rusak ke area line lain',
        'Menjaga area kerja tetap tertata, bersih, aman, dan menjadi kebiasaan kerja harian',
        'D'
      ),
      (
        5,
        'Kualitas & Standar Produk',
        'Ketika menemukan produk dengan cacat (defect) melebihi standar kualitas, apa yang harus dilakukan operator?',
        'Tetap mencampurkannya ke batch produk bagus agar kuantitas terpenuhi',
        'Memisahkan produk ke area karantina/NG dan melaporkannya sesuai SOP',
        'Membuangnya diam-diam tanpa mencatat di laporan',
        'Mengabaikannya karena bukan tanggung jawab operator',
        'B'
      );
  end if;
end $$;
