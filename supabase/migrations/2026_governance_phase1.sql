-- Migrasi Fase 1 Upgrade Governance & Intelligence CMS Anggota HIMKI
-- (A) Tata Kelola 18 DPD: profil kepengurusan, SK & masa bakti Musda, aset showroom, program daerah
-- (B) Keaktifan Organisasi Anggota: status iuran tahunan & log partisipasi program nasional
-- Jalankan di Supabase SQL Editor.

-- ============================================================================
-- A. KOLOM TATA KELOLA 18 DPD (public.dpd)
-- ============================================================================
alter table public.dpd add column if not exists ketua_dpd text;
alter table public.dpd add column if not exists sekretaris_dpd text;
alter table public.dpd add column if not exists alamat_sekretariat text;
alter table public.dpd add column if not exists email_sekretariat text;
alter table public.dpd add column if not exists telepon_sekretariat text;
alter table public.dpd add column if not exists nomor_sk text;
alter table public.dpd add column if not exists tanggal_sk date;
alter table public.dpd add column if not exists masa_bakti_selesai date;
alter table public.dpd add column if not exists aset_showroom jsonb not null default '[]'::jsonb;
alter table public.dpd add column if not exists program_daerah jsonb not null default '[]'::jsonb;

-- Pastikan RLS UPDATE untuk tabel dpd mengizinkan:
-- 1) superadmin_dpp & admin_pusat mengedit semua DPD
-- 2) admin_dpd mengedit hanya DPD wilayahnya sendiri
do $$
begin
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'dpd' and c.relrowsecurity
  ) then
    drop policy if exists "Pengurus dapat memperbarui tata kelola DPD sesuai peran" on public.dpd;
    create policy "Pengurus dapat memperbarui tata kelola DPD sesuai peran"
      on public.dpd
      for update
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid()
            and (
              p.role in ('superadmin_dpp', 'admin_pusat')
              or (p.role = 'admin_dpd' and p.dpd_id = public.dpd.id)
            )
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid()
            and (
              p.role in ('superadmin_dpp', 'admin_pusat')
              or (p.role = 'admin_dpd' and p.dpd_id = public.dpd.id)
            )
        )
      );
  end if;
end $$;

-- ============================================================================
-- B. KOLOM IURAN & PARTISIPASI PROGRAM ANGGOTA (public.anggota)
-- ============================================================================
alter table public.anggota add column if not exists status_iuran text not null default 'Belum Terdata';
alter table public.anggota add column if not exists tahun_iuran_terakhir integer;
alter table public.anggota add column if not exists riwayat_partisipasi jsonb not null default '[]'::jsonb;
