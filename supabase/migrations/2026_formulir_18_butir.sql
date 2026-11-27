-- Migrasi Formulir Pendaftaran Resmi HIMKI (Butir 1 s/d 18)
-- Jalankan di Supabase SQL Editor.

alter table public.anggota add column if not exists status_badan_usaha text[] not null default '{}';
alter table public.anggota add column if not exists tahun_berdiri integer;
alter table public.anggota add column if not exists nomor_npwp text;
alter table public.anggota add column if not exists alamat_npwp text;
alter table public.anggota add column if not exists fax_kantor text;
alter table public.anggota add column if not exists alamat_pabrik jsonb;
alter table public.anggota add column if not exists alamat_showroom jsonb;
alter table public.anggota add column if not exists nama_owner text;
alter table public.anggota add column if not exists no_hp_owner text;
alter table public.anggota add column if not exists omset_tahunan_idr numeric default 0;
alter table public.anggota add column if not exists pasar_dalam_negeri_persen integer default 100;
alter table public.anggota add column if not exists pasar_luar_negeri_persen integer default 0;
alter table public.anggota add column if not exists bidang_usaha jsonb;
alter table public.anggota add column if not exists produk_detail jsonb;
alter table public.anggota add column if not exists merek_produk text;
alter table public.anggota add column if not exists kategori_produk text;
alter table public.anggota add column if not exists kebutuhan_bahan_baku jsonb;
alter table public.anggota add column if not exists kapasitas_pcs_bulan integer default 0;
alter table public.anggota add column if not exists kapasitas_container_bulan numeric default 0;
alter table public.anggota add column if not exists tenaga_kerja_tetap integer default 0;
alter table public.anggota add column if not exists tenaga_kerja_tidak_tetap integer default 0;
alter table public.anggota add column if not exists dokumen_legalitas jsonb;
alter table public.anggota add column if not exists sertifikat_dimiliki text[] not null default '{}';
alter table public.anggota add column if not exists foto_produk_urls text[] not null default '{}';
