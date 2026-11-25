export const BADAN_USAHA = ['PT', 'CV', 'UD', 'Koperasi', 'Lainnya'] as const
export const SKALA_USAHA = ['UMKM', 'UKM', 'Menengah', 'PT Besar'] as const
export const STATUS_KEANGGOTAAN = ['Aktif', 'Non-Aktif', 'Pending Verifikasi'] as const

export type BadanUsaha = (typeof BADAN_USAHA)[number]
export type SkalaUsaha = (typeof SKALA_USAHA)[number]
export type StatusKeanggotaan = (typeof STATUS_KEANGGOTAAN)[number]

export interface Anggota {
  id: string
  nomor_anggota: string
  nama_perusahaan: string
  badan_usaha: BadanUsaha
  skala_usaha: SkalaUsaha
  dpd_id: string
  alamat_lengkap: string
  kota_kabupaten: string
  email_utama: string
  telepon_pic: string
  nama_pic: string
  website_url: string | null
  katalog_url: string | null
  status_keanggotaan: StatusKeanggotaan
  logo_url: string | null
  dokumen_legalitas_url: string | null
  created_at?: string
  updated_at?: string
  tanggal_terbit_kta?: string | null
  berlaku_sampai?: string | null
  dpd?: { id: string; name: string } | null
}

export type AnggotaInput = Omit<Anggota, 'id' | 'created_at' | 'updated_at' | 'dpd'>
