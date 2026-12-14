-- Migrasi Modul Helpdesk & Eskalasi Regulasi (Anggota -> DPD -> DPP)
-- Jalankan di Supabase SQL Editor.

create table if not exists public.tiket_aspirasi (
  id uuid primary key default gen_random_uuid(),
  kode_tiket text not null unique,
  anggota_id uuid not null references public.anggota(id) on delete cascade,
  dpd_id uuid not null references public.dpd(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  kategori text not null,
  prioritas text not null default 'Normal',
  judul text not null,
  kronologi text not null,
  lampiran_url text,
  status text not null default 'Menunggu Respon DPD',
  tanggapan_dpd text,
  tanggapan_dpp text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tiket_aspirasi_dpd_id on public.tiket_aspirasi (dpd_id);
create index if not exists idx_tiket_aspirasi_anggota_id on public.tiket_aspirasi (anggota_id);
create index if not exists idx_tiket_aspirasi_status on public.tiket_aspirasi (status);
create index if not exists idx_tiket_aspirasi_created_at on public.tiket_aspirasi (created_at desc);

alter table public.tiket_aspirasi enable row level security;

-- 1) SELECT:
-- - superadmin_dpp & admin_pusat: melihat semua tiket
-- - admin_dpd: melihat tiket di wilayah DPD miliknya
-- - member: melihat tiket milik perusahaannya sendiri
drop policy if exists "Tiket SELECT sesuai peran" on public.tiket_aspirasi;
create policy "Tiket SELECT sesuai peran"
  on public.tiket_aspirasi
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and (
          p.role in ('superadmin_dpp', 'admin_pusat')
          or (p.role = 'admin_dpd' and p.dpd_id = public.tiket_aspirasi.dpd_id)
          or (
            p.role = 'member'
            and exists (
              select 1 from public.anggota a
              where a.id = public.tiket_aspirasi.anggota_id
                and a.user_id = auth.uid()
            )
          )
        )
    )
  );

-- 2) INSERT:
-- - superadmin_dpp & admin_pusat: dapat mencatat aspirasi untuk anggota manapun
-- - admin_dpd: dapat mencatat aspirasi untuk anggota di wilayah DPD miliknya
-- - member: dapat mengajukan tiket hanya untuk perusahaannya sendiri
drop policy if exists "Tiket INSERT sesuai peran" on public.tiket_aspirasi;
create policy "Tiket INSERT sesuai peran"
  on public.tiket_aspirasi
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and (
          p.role in ('superadmin_dpp', 'admin_pusat')
          or (p.role = 'admin_dpd' and p.dpd_id = public.tiket_aspirasi.dpd_id)
          or (
            p.role = 'member'
            and exists (
              select 1 from public.anggota a
              where a.id = public.tiket_aspirasi.anggota_id
                and a.user_id = auth.uid()
                and a.dpd_id = public.tiket_aspirasi.dpd_id
            )
          )
        )
    )
  );

-- 3) UPDATE:
-- - superadmin_dpp & admin_pusat: dapat menanggapi & mengubah status semua tiket
-- - admin_dpd: dapat menanggapi & mengubah status tiket di wilayah DPD miliknya
drop policy if exists "Tiket UPDATE pengurus sesuai peran" on public.tiket_aspirasi;
create policy "Tiket UPDATE pengurus sesuai peran"
  on public.tiket_aspirasi
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and (
          p.role in ('superadmin_dpp', 'admin_pusat')
          or (p.role = 'admin_dpd' and p.dpd_id = public.tiket_aspirasi.dpd_id)
        )
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and (
          p.role in ('superadmin_dpp', 'admin_pusat')
          or (p.role = 'admin_dpd' and p.dpd_id = public.tiket_aspirasi.dpd_id)
        )
    )
  );
