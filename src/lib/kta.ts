const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

/** Parse "YYYY-MM-DD" (atau ISO) sebagai tanggal lokal tanpa pergeseran zona waktu. */
export function parseDateOnly(value?: string | null): Date | null {
  if (!value) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addYears(d: Date, years: number): Date {
  const r = new Date(d.getFullYear() + years, d.getMonth(), d.getDate())
  // 29 Feb -> 1 Mar pada tahun non-kabisat: mundurkan ke 28 Feb
  if (r.getMonth() !== d.getMonth()) return new Date(d.getFullYear() + years, d.getMonth() + 1, 0)
  return r
}

/** "30 Oktober 2026" */
export function formatIdDate(d: Date): string {
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`
}

export function resolveKtaDates(terbit?: string | null, berlaku?: string | null, createdAt?: string | null) {
  const issued = parseDateOnly(terbit) ?? parseDateOnly(createdAt) ?? new Date()
  const expires = parseDateOnly(berlaku) ?? addYears(issued, 4)
  return { issued, expires, usedFallback: !parseDateOnly(terbit) }
}

/** "24 Nov 2026, 16.22 WIB" atau "Belum pernah login" */
export function formatLastLogin(iso?: string | null): string {
  if (!iso) return 'Belum pernah login'
  const t = new Date(iso)
  if (Number.isNaN(t.getTime())) return 'Belum pernah login'
  const s = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(t)
  return `${s} WIB`
}
