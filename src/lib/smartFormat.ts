const LEGAL_DOTTED = /^(PT|CV|UD)\.\s*/
const LEGAL_SPACED = /^(PT|CV|UD|KOPERASI)\s+/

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

const PREFIX_BY_BADAN: Record<string, string> = {
  PT: 'PT. ',
  CV: 'CV. ',
  UD: 'UD. ',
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
