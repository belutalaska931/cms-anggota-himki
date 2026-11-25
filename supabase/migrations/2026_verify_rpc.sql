-- RPC Publik Verifikasi Keaslian KTA HIMKI (aman: tidak mengekspos email, telepon, atau nilai ekspor)
-- Jalankan di Supabase SQL Editor.

create or replace function public.verify_anggota_public(lookup_key text)
returns table (
  id uuid,
  nomor_anggota text,
  nama_perusahaan text,
  badan_usaha text,
  dpd_name text,
  status_keanggotaan text,
  tanggal_terbit_kta date,
  berlaku_sampai date,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    a.id,
    a.nomor_anggota,
    a.nama_perusahaan,
    a.badan_usaha::text,
    coalesce(d.name, '-') as dpd_name,
    a.status_keanggotaan::text,
    a.tanggal_terbit_kta,
    a.berlaku_sampai,
    a.created_at
  from public.anggota a
  left join public.dpd d on d.id = a.dpd_id
  where
    a.id::text = trim(lookup_key)
    or lower(trim(a.nomor_anggota)) = lower(trim(lookup_key))
  limit 1;
$$;

grant execute on function public.verify_anggota_public(text) to anon, authenticated;
