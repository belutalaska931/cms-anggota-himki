-- Migrasi Fase 2: Self-Service Member Portal (role: 'member')
-- Jalankan di Supabase SQL Editor.

-- 1) Kolom user_id pada public.anggota untuk mengikat akun portal mandiri perusahaan
alter table public.anggota
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create unique index if not exists idx_anggota_user_id_unique
  on public.anggota (user_id)
  where user_id is not null;

-- Pastikan constraint role pada public.profiles (jika ada) mengizinkan 'member'
do $$
declare
  c_name text;
begin
  select conname into c_name
  from pg_constraint
  where conrelid = 'public.profiles'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%role%'
    and pg_get_constraintdef(oid) not ilike '%member%'
  limit 1;

  if c_name is not null then
    execute format('alter table public.profiles drop constraint %I', c_name);
    alter table public.profiles
      add constraint profiles_role_check
      check (role in ('superadmin_dpp', 'admin_pusat', 'admin_dpd', 'member'));
  end if;
end $$;

-- 2) RPC Validasi Klaim Akun Perusahaan (publik / anon + authenticated)
-- Tidak mengekspos data sensitif; hanya mengembalikan status cocok & sudah diklaim atau belum.
create or replace function public.validate_member_claim(
  p_nomor_anggota text,
  p_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec record;
begin
  select id, nama_perusahaan, user_id
  into v_rec
  from public.anggota
  where lower(trim(nomor_anggota)) = lower(trim(coalesce(p_nomor_anggota, '')))
    and lower(trim(email_utama)) = lower(trim(coalesce(p_email, '')))
  limit 1;

  if not found then
    return jsonb_build_object(
      'found', false,
      'already_claimed', false,
      'nama_perusahaan', null
    );
  end if;

  return jsonb_build_object(
    'found', true,
    'already_claimed', (v_rec.user_id is not null),
    'nama_perusahaan', v_rec.nama_perusahaan
  );
end;
$$;

grant execute on function public.validate_member_claim(text, text) to anon, authenticated;

-- 3) RPC Penyelesaian Klaim Akun Perusahaan (hanya user yang baru login/signup)
create or replace function public.complete_member_claim(
  p_nomor_anggota text,
  p_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rec record;
begin
  if v_uid is null then
    raise exception 'Sesi autentikasi tidak ditemukan. Silakan ulangi proses aktivasi.';
  end if;

  select id, dpd_id, nama_perusahaan, nama_pic, user_id
  into v_rec
  from public.anggota
  where lower(trim(nomor_anggota)) = lower(trim(coalesce(p_nomor_anggota, '')))
    and lower(trim(email_utama)) = lower(trim(coalesce(p_email, '')))
  for update;

  if not found then
    raise exception 'Kombinasi Nomor KTA dan Email Perusahaan tidak cocok.';
  end if;

  if v_rec.user_id is not null and v_rec.user_id <> v_uid then
    raise exception 'Akun perusahaan ini sudah diaktivasi oleh pengguna lain.';
  end if;

  update public.anggota
  set user_id = v_uid
  where id = v_rec.id;

  insert into public.profiles (id, full_name, email, role, dpd_id)
  values (
    v_uid,
    coalesce(nullif(trim(v_rec.nama_pic), ''), v_rec.nama_perusahaan),
    lower(trim(p_email)),
    'member',
    v_rec.dpd_id
  )
  on conflict (id) do update
  set
    full_name = coalesce(nullif(trim(v_rec.nama_pic), ''), v_rec.nama_perusahaan),
    email = lower(trim(p_email)),
    role = 'member',
    dpd_id = v_rec.dpd_id;

  return jsonb_build_object(
    'success', true,
    'anggota_id', v_rec.id,
    'nama_perusahaan', v_rec.nama_perusahaan
  );
end;
$$;

grant execute on function public.complete_member_claim(text, text) to authenticated;

-- 4) RLS untuk role 'member' pada tabel public.anggota (hanya 1 baris milik sendiri)
do $$
begin
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'anggota' and c.relrowsecurity
  ) then
    drop policy if exists "Member hanya dapat membaca data perusahaannya sendiri" on public.anggota;
    create policy "Member hanya dapat membaca data perusahaannya sendiri"
      on public.anggota
      for select
      to authenticated
      using (
        user_id = auth.uid()
        and exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'member'
        )
      );

    drop policy if exists "Member hanya dapat memperbarui data perusahaannya sendiri" on public.anggota;
    create policy "Member hanya dapat memperbarui data perusahaannya sendiri"
      on public.anggota
      for update
      to authenticated
      using (
        user_id = auth.uid()
        and exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'member'
        )
      )
      with check (
        user_id = auth.uid()
        and exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'member'
        )
      );
  end if;
end $$;

-- 5) Trigger perlindungan field administratif agar role 'member' tidak dapat memodifikasi data resmi DPP/DPD
create or replace function public.guard_member_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    return new;
  end if;

  select role into v_role from public.profiles where id = auth.uid();
  if v_role = 'member' then
    new.nomor_anggota := old.nomor_anggota;
    new.dpd_id := old.dpd_id;
    new.status_keanggotaan := old.status_keanggotaan;
    new.status_iuran := old.status_iuran;
    new.tahun_iuran_terakhir := old.tahun_iuran_terakhir;
    new.riwayat_partisipasi := old.riwayat_partisipasi;
    new.tanggal_terbit_kta := old.tanggal_terbit_kta;
    new.berlaku_sampai := old.berlaku_sampai;
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_member_admin_fields on public.anggota;
create trigger trg_guard_member_admin_fields
  before update on public.anggota
  for each row
  execute function public.guard_member_admin_fields();
