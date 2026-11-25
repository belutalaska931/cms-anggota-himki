import type { Anggota } from '../types/anggota'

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

/**
 * Menghitung Skor Kelengkapan Data Anggota (0% - 100%) berdasarkan 10 field penting:
 * 1. nomor_anggota, 2. nama_perusahaan, 3. badan_usaha, 4. skala_usaha,
 * 5. kota_kabupaten, 6. alamat_lengkap, 7. nama_pic, 8. telepon_pic,
 * 9. email_utama, 10. (website_url ATAU katalog_url ATAU logo_url).
 */
export function calculateMemberCompleteness(anggota: CompletenessInput): CompletenessResult {
  const checks: { label: string; ok: boolean }[] = [
    { label: 'Nomor Anggota', ok: isFilled(anggota.nomor_anggota) },
    { label: 'Nama Perusahaan', ok: isFilled(anggota.nama_perusahaan) },
    { label: 'Badan Usaha', ok: isFilled(anggota.badan_usaha) },
    { label: 'Skala Usaha', ok: isFilled(anggota.skala_usaha) },
    { label: 'Kota/Kabupaten', ok: isFilled(anggota.kota_kabupaten) },
    { label: 'Alamat Lengkap', ok: isFilled(anggota.alamat_lengkap) },
    { label: 'Nama PIC', ok: isFilled(anggota.nama_pic) },
    { label: 'Telepon PIC', ok: isFilled(anggota.telepon_pic) },
    { label: 'Email Utama', ok: isFilled(anggota.email_utama) },
    {
      label: 'Website / Katalog / Logo',
      ok: isFilled(anggota.website_url) || isFilled(anggota.katalog_url) || isFilled(anggota.logo_url),
    },
  ]

  const filled = checks.filter((c) => c.ok).length
  const total = checks.length
  const score = Math.round((filled / total) * 100)
  const missing = checks.filter((c) => !c.ok).map((c) => c.label)

  return { score, filled, total, missing }
}
