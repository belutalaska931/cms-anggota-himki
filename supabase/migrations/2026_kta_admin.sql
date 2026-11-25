-- Migrasi pendukung fitur: tambah user, terakhir login, reset password, KTA.
-- Jalankan di Supabase SQL Editor.

-- 1) Kolom baru
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists last_sign_in_at timestamptz;
alter table public.anggota  add column if not exists tanggal_terbit_kta date;
alter table public.anggota  add column if not exists berlaku_sampai date;

-- 2) Trigger: isi profiles saat user baru dibuat (signUp)
-- PERINGATAN KEAMANAN: role diambil dari user_metadata yang dikirim client. Jika signup publik
-- aktif, siapa pun yang tahu anon key bisa mendaftar sebagai superadmin_dpp. Mitigasi:
-- matikan "Allow new users to sign up" dan buat user via Edge Function/service role,
-- atau paksa role = 'admin_dpd' di sini lalu naikkan role lewat halaman Manajemen Admin DPD.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, role, dpd_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'admin_dpd'),
    nullif(new.raw_user_meta_data->>'dpd_id', '')::uuid
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3) Sinkron last_sign_in_at dari auth.users ke profiles
create or replace function public.sync_last_sign_in()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set last_sign_in_at = new.last_sign_in_at where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_signed_in on auth.users;
create trigger on_auth_user_signed_in after update of last_sign_in_at on auth.users
  for each row execute function public.sync_last_sign_in();

-- 4) Backfill data yang sudah ada
update public.profiles p set email = u.email, last_sign_in_at = u.last_sign_in_at
from auth.users u where u.id = p.id;
