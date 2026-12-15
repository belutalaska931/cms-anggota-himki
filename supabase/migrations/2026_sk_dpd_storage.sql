-- Migrasi Penyimpanan Dokumen PDF SK DPP untuk 18 DPD (Bucket Privat: sk-dpd)
-- Jalankan di Supabase SQL Editor bila kolom dokumen_sk_url atau bucket sk-dpd belum tersedia.

-- 1. Tambahkan kolom referensi path PDF SK pada tabel public.dpd
alter table public.dpd add column if not exists dokumen_sk_url text;

-- 2. Buat bucket privat 'sk-dpd' (khusus PDF, maks 5 MB setelah kompresi otomatis di browser)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sk-dpd', 'sk-dpd', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['application/pdf'];

-- 3. Kebijakan RLS Storage untuk bucket 'sk-dpd':
-- - superadmin_dpp & admin_pusat: akses penuh seluruh folder DPD
-- - admin_dpd: akses terbatas hanya pada folder '<dpd_id>/' miliknya sendiri
drop policy if exists "SK DPD SELECT pengurus sesuai peran" on storage.objects;
create policy "SK DPD SELECT pengurus sesuai peran"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'sk-dpd'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and (
          p.role in ('superadmin_dpp', 'admin_pusat')
          or (p.role = 'admin_dpd' and p.dpd_id::text = (storage.foldername(name))[1])
        )
    )
  );

drop policy if exists "SK DPD INSERT pengurus sesuai peran" on storage.objects;
create policy "SK DPD INSERT pengurus sesuai peran"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'sk-dpd'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and (
          p.role in ('superadmin_dpp', 'admin_pusat')
          or (p.role = 'admin_dpd' and p.dpd_id::text = (storage.foldername(name))[1])
        )
    )
  );

drop policy if exists "SK DPD UPDATE pengurus sesuai peran" on storage.objects;
create policy "SK DPD UPDATE pengurus sesuai peran"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'sk-dpd'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and (
          p.role in ('superadmin_dpp', 'admin_pusat')
          or (p.role = 'admin_dpd' and p.dpd_id::text = (storage.foldername(name))[1])
        )
    )
  );

drop policy if exists "SK DPD DELETE pengurus sesuai peran" on storage.objects;
create policy "SK DPD DELETE pengurus sesuai peran"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'sk-dpd'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and (
          p.role in ('superadmin_dpp', 'admin_pusat')
          or (p.role = 'admin_dpd' and p.dpd_id::text = (storage.foldername(name))[1])
        )
    )
  );
