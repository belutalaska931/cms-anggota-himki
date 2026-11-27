import type { Anggota, BidangUsahaJson } from '../types/anggota'

export type CompletenessInput = Partial<
  Pick<
    Anggota,
    | 'nomor_anggota'
    | 'nama_perusahaan'
    | 'badan_usaha'
    | 'skala_usaha'
    | 'kota_kabupaten'
    | 'alamat_lengkap'
    | 'nama_pic'
    | 'telepon_pic'
    | 'email_utama'
    | 'website_url'
    | 'katalog_url'
    | 'logo_url'
    | 'kategori_produk'
    | 'tahun_berdiri'
    | 'nomor_npwp'
    | 'nama_owner'
    | 'bidang_usaha'
    | 'kapasitas_container_bulan'
    | 'tenaga_kerja_tetap'
    | 'sertifikat_dimiliki'
  >
>

export interface CompletenessResult {
  score: number
  filled: number
  total: number
  missing: string[]
}

function isFilled(value?: string | null): boolean {
  if (!value) return false
  const v = value.trim()
  if (!v) return false
  const lower = v.toLowerCase()
  return lower !== '-' && lower !== 'n/a' && lower !== 'null'
}

function isPositiveNum(value?: number | null): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function hasBidangUsaha(b?: BidangUsahaJson | null): boolean {
  if (!b) return false
  return (
    (Array.isArray(b.furniture) && b.furniture.length > 0) ||
    isFilled(b.furniture_lainnya) ||
    (Array.isArray(b.kerajinan) && b.kerajinan.length > 0) ||
    isFilled(b.kerajinan_lainnya) ||
    (Array.isArray(b.pendukung) && b.pendukung.length > 0) ||
    isFilled(b.pendukung_lainnya)
  )
}

/**
 * Menghitung Skor Kelengkapan Data Anggota (0% - 100%) berdasarkan 17 atribut utama
 * Formulir Pendaftaran Resmi HIMKI (Butir 1–18).
 */
export function calculateMemberCompleteness(anggota: CompletenessInput): CompletenessResult {
  const checks: { label: string; ok: boolean }[] = [
    { label: 'Nomor Anggota', ok: isFilled(anggota.nomor_anggota) },
    { label: 'Nama Perusahaan', ok: isFilled(anggota.nama_perusahaan) },
    { label: 'Badan Usaha', ok: isFilled(anggota.badan_usaha) },
    { label: 'Skala Usaha', ok: isFilled(anggota.skala_usaha) },
    { label: 'Tahun Berdiri', ok: isPositiveNum(anggota.tahun_berdiri) },
    { label: 'Nomor NPWP', ok: isFilled(anggota.nomor_npwp) },
    { label: 'Kota/Kabupaten', ok: isFilled(anggota.kota_kabupaten) },
    { label: 'Alamat Kantor', ok: isFilled(anggota.alamat_lengkap) },
    { label: 'Nama Pemilik/Owner', ok: isFilled(anggota.nama_owner) },
    { label: 'Nama PIC', ok: isFilled(anggota.nama_pic) },
    { label: 'Telepon PIC', ok: isFilled(anggota.telepon_pic) },
    { label: 'Email Kantor', ok: isFilled(anggota.email_utama) },
    { label: 'Bidang Usaha', ok: hasBidangUsaha(anggota.bidang_usaha) },
    { label: 'Kapasitas Container/Bln', ok: isPositiveNum(anggota.kapasitas_container_bulan) },
    { label: 'Tenaga Kerja Tetap', ok: isPositiveNum(anggota.tenaga_kerja_tetap) },
    {
      label: 'Sertifikat Perusahaan',
      ok: Array.isArray(anggota.sertifikat_dimiliki) && anggota.sertifikat_dimiliki.length > 0,
    },
    {
      label: 'Website / Produk / Logo',
      ok:
        isFilled(anggota.website_url) ||
        isFilled(anggota.katalog_url) ||
        isFilled(anggota.kategori_produk) ||
        isFilled(anggota.logo_url),
    },
  ]

  const filled = checks.filter((c) => c.ok).length
  const total = checks.length
  const score = Math.round((filled / total) * 100)
  const missing = checks.filter((c) => !c.ok).map((c) => c.label)

  return { score, filled, total, missing }
}
