export const TIKET_STATUSES = [
  'Menunggu Respon DPD',
  'Ditangani DPD',
  'Dieskalasi ke DPP',
  'Ditangani DPP',
  'Selesai',
] as const

export const TIKET_KATEGORI = [
  'Regulasi & SVLK / V-Legal',
  'Bahan Baku Kayu / Rotan',
  'Ekspor, Kepabeanan & Karantina',
  'Pameran, Promosi & Business Matching',
  'Pembiayaan & Restrukturisasi Mesin',
  'Keanggotaan & KTA',
  'Lainnya',
] as const

export const TIKET_PRIORITAS = ['Normal', 'Mendesak'] as const

export type TiketStatus = (typeof TIKET_STATUSES)[number]
export type TiketKategori = (typeof TIKET_KATEGORI)[number]
export type TiketPrioritas = (typeof TIKET_PRIORITAS)[number]

export interface TiketAnggotaRef {
  id: string
  nama_perusahaan: string
  badan_usaha?: string | null
  nomor_anggota?: string | null
}

export interface TiketDpdRef {
  id: string
  name: string
}

export interface TiketAspirasi {
  id: string
  kode_tiket: string
  anggota_id: string
  dpd_id: string
  user_id?: string | null
  kategori: string
  prioritas: TiketPrioritas
  judul: string
  kronologi: string
  lampiran_url?: string | null
  status: TiketStatus
  tanggapan_dpd?: string | null
  tanggapan_dpp?: string | null
  created_at: string
  updated_at?: string | null
  anggota?: TiketAnggotaRef | null
  dpd?: TiketDpdRef | null
}

/** Generate kode tiket unik format HMK-YYYY-XXXX */
export function generateKodeTiket(): string {
  const year = new Date().getFullYear()
  const bytes = new Uint32Array(1)
  crypto.getRandomValues(bytes)
  const num = String(1000 + (bytes[0] % 9000))
  return `HMK-${year}-${num}`
}
