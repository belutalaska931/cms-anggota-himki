const LEGAL_PREFIX_RE = /^(pt|cv|ud|fa|koperasi)(\.|\s|$)/i

/**
 * Mengembalikan nama perusahaan tanpa duplikasi prefix badan usaha.
 * Jika nama_perusahaan sudah diawali PT, CV, UD, FA, atau Koperasi (case-insensitive),
 * nama_perusahaan ditampilkan langsung apa adanya.
 */
export function formatCompanyName(namaPerusahaan: string, badanUsaha?: string | null): string {
  const name = namaPerusahaan.trim()
  if (!name) return ''
  if (LEGAL_PREFIX_RE.test(name)) return name
  const prefix = badanUsaha?.trim()
  if (!prefix || prefix.toLowerCase() === 'lainnya') return name
  return `${prefix} ${name}`
}
