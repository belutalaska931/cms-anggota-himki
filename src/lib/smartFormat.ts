const LEGAL_DOTTED = /^(PT|CV|UD|FA)\.\s*/
const LEGAL_SPACED = /^(PT|CV|UD|FA|KOPERASI)\s+/

/**
 * Menormalkan input website/katalog:
 * "eastcolonial.com" -> "https://eastcolonial.com". Kosong tetap kosong.
 */
export function normalizeUrl(value: string): string {
  const v = value.trim().replace(/\s+/g, '')
  if (!v) return ''
  if (/^https?:\/\//i.test(v)) return v
  return `https://${v.replace(/^\/+/, '')}`
}

export function isValidWebUrl(value: string): boolean {
  try {
    const u = new URL(value)
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.')
  } catch {
    return false
  }
}

/**
 * Memastikan URL aman untuk dirender pada atribut href/src (hanya protokol http: atau https:).
 * Mencegah Stored XSS melalui skema berbahaya seperti javascript: atau data:.
 */
export function safeHttpUrl(href?: string | null): string | null {
  if (!href) return null
  const trimmed = href.trim()
  if (!trimmed) return null
  try {
    const u = new URL(trimmed)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

const PREFIX_BY_BADAN: Record<string, string> = {
  PT: 'PT. ',
  CV: 'CV. ',
  UD: 'UD. ',
  FA: 'FA. ',
  Koperasi: 'KOPERASI ',
}

/**
 * Huruf kapital, rapikan spasi, dan sesuaikan awalan badan usaha dengan dropdown.
 * "awi circle indonesia" + PT -> "PT. AWI CIRCLE INDONESIA" (tanpa dobel "PT PT.").
 */
export function formatCompanyInput(name: string, badan: string): string {
  let n = name.replace(/\s+/g, ' ').trim().toUpperCase()
  if (!n) return ''
  const prefix = PREFIX_BY_BADAN[badan]
  if (!prefix) return n // Lainnya / belum dipilih: hanya kapital & rapikan spasi
  let changed = true
  while (changed) {
    changed = false
    if (LEGAL_DOTTED.test(n)) {
      n = n.replace(LEGAL_DOTTED, '')
      changed = true
    } else if (LEGAL_SPACED.test(n)) {
      n = n.replace(LEGAL_SPACED, '')
      changed = true
    }
  }
  return n ? `${prefix}${n}` : ''
}

/**
 * Format otomatis NPWP: XX.XXX.XXX.X-XXX.XXX (15 digit) atau 16 digit NIK-NPWP.
 */
export function formatNpwp(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 16)
  if (!d) return ''
  if (d.length <= 2) return d
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`
  if (d.length <= 9) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}.${d.slice(8)}`
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}.${d.slice(8, 9)}-${d.slice(9)}`
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}.${d.slice(8, 9)}-${d.slice(9, 12)}.${d.slice(12)}`
}
