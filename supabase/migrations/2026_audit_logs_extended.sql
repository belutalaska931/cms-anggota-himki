-- Migrasi Perluasan Tabel Audit Log Multi-Modul (public.audit_logs)
-- Jalankan di Supabase SQL Editor bila kolom lanjutan belum tersedia.

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  module text default 'Keanggotaan',
  action text not null,
  target_id text,
  target_label text,
  user_id uuid references auth.users(id) on delete set null,
  user_email text,
  user_name text,
  user_role text,
  details jsonb,
  actor_name text,
  summary text
);

alter table public.audit_logs add column if not exists module text default 'Keanggotaan';
alter table public.audit_logs add column if not exists target_id text;
alter table public.audit_logs add column if not exists target_label text;
alter table public.audit_logs add column if not exists user_id uuid;
alter table public.audit_logs add column if not exists user_email text;
alter table public.audit_logs add column if not exists user_name text;
alter table public.audit_logs add column if not exists user_role text;
alter table public.audit_logs add column if not exists details jsonb;

create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_module on public.audit_logs (module);

alter table public.audit_logs enable row level security;

-- Superadmin dapat membaca seluruh riwayat Audit Log
drop policy if exists "Audit Log SELECT superadmin" on public.audit_logs;
create policy "Audit Log SELECT superadmin"
  on public.audit_logs
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'superadmin_dpp'
    )
  );

-- Seluruh user terautentikasi dapat mencatat aktivitasnya sendiri ke audit_logs
drop policy if exists "Audit Log INSERT authenticated" on public.audit_logs;
create policy "Audit Log INSERT authenticated"
  on public.audit_logs
  for insert
  to authenticated
  with check (auth.uid() is not null);
