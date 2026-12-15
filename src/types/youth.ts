export const YOUTH_KATEGORI_PERAN = [
  'Pengusaha / Owner',
  'Generasi Penerus / Afiliasi',
  'Pengusaha / Studio',
  'Calon Wirausaha / Perintis',
  'Akademisi / Profesional',
  'Anggota Youth',
] as const

export type YouthKategoriPeran = (typeof YOUTH_KATEGORI_PERAN)[number]

export interface YouthMember {
  id: string
  nama_lengkap: string
  dpd_id: string | null
  nama_usaha: string | null
  kategori_peran: string | null
  no_whatsapp: string | null
  instagram: string | null
  keterangan: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface YouthMemberInput {
  nama_lengkap: string
  dpd_id: string
  nama_usaha: string
  kategori_peran: YouthKategoriPeran
  no_whatsapp: string | null
  instagram: string | null
  keterangan: string | null
}

/**
 * Normalisasi nomor WhatsApp ke format internasional tanpa '+' (contoh: 0812... -> 62812...).
 * Mengembalikan null bila tidak ada angka yang valid.
 */
export function normalizeWhatsappNumber(raw?: string | null): string | null {
  if (!raw) return null
  const digits = raw.replace(/\D/g, '')
  if (digits.length < 7) return null
  if (digits.startsWith('08')) return `62${digits.slice(1)}`
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  if (digits.startsWith('8')) return `62${digits}`
  return digits
}

/** Bangun tautan langsung WhatsApp wa.me/... yang aman. */
export function buildWhatsappUrl(raw?: string | null): string | null {
  const normalized = normalizeWhatsappNumber(raw)
  return normalized ? `https://wa.me/${normalized}` : null
}

/**
 * Ekstrak username Instagram bersih tanpa '@', baik dari '@akun', 'akun', maupun URL instagram.com.
 */
export function normalizeInstagramHandle(raw?: string | null): string | null {
  if (!raw) return null
  let value = raw.trim()
  if (!value || value === '-') return null

  // Jika berupa URL Instagram penuh
  if (/^https?:\/\//i.test(value) || value.toLowerCase().includes('instagram.com/')) {
    try {
      const prefixed = /^https?:\/\//i.test(value) ? value : `https://${value}`
      const u = new URL(prefixed)
      const seg = u.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean)[0]
      if (seg) value = seg
    } catch {
      /* fallback ke parsing biasa */
    }
  }

  value = value.replace(/^@+/, '').split(/[/?#\s]/)[0]?.trim() ?? ''
  if (!value || !/^[a-zA-Z0-9._]{1,30}$/.test(value)) return null
  return value
}

/** Bangun URL profil Instagram yang aman dari handle mentah. */
export function buildInstagramUrl(raw?: string | null): string | null {
  const handle = normalizeInstagramHandle(raw)
  return handle ? `https://instagram.com/${encodeURIComponent(handle)}` : null
}

/** Cocokkan label kategori peran mentah ke salah satu nilai resmi YOUTH_KATEGORI_PERAN. */
export function normalizeYouthKategori(raw?: string | null): YouthKategoriPeran {
  const v = (raw ?? '').trim().toLowerCase()
  if (!v) return 'Anggota Youth'

  const exact = YOUTH_KATEGORI_PERAN.find((opt) => opt.toLowerCase() === v)
  if (exact) return exact

  if (v.includes('studio')) return 'Pengusaha / Studio'
  if (v.includes('owner') || v.includes('pemilik') || v.includes('pengusaha')) return 'Pengusaha / Owner'
  if (v.includes('penerus') || v.includes('afiliasi') || v.includes('keluarga') || v.includes('generasi')) {
    return 'Generasi Penerus / Afiliasi'
  }
  if (v.includes('perintis') || v.includes('calon') || v.includes('wirausaha') || v.includes('startup')) {
    return 'Calon Wirausaha / Perintis'
  }
  if (v.includes('akademisi') || v.includes('profesional') || v.includes('dosen') || v.includes('desainer')) {
    return 'Akademisi / Profesional'
  }
  return 'Anggota Youth'
}
