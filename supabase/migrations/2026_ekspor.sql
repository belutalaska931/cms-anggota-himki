-- Migrasi Data Ekspor Anggota (is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd)
-- Jalankan di Supabase SQL Editor.

alter table public.anggota add column if not exists is_ekspor boolean not null default false;
alter table public.anggota add column if not exists negara_tujuan_ekspor text[] not null default '{}';
alter table public.anggota add column if not exists nilai_ekspor_usd numeric not null default 0;
