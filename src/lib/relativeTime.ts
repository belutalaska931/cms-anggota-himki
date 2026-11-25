const UNITS: { max: number; divisor: number; unit: Intl.RelativeTimeFormatUnit }[] = [
  { max: 60, divisor: 1, unit: 'second' },
  { max: 3600, divisor: 60, unit: 'minute' },
  { max: 86400, divisor: 3600, unit: 'hour' },
  { max: 604800, divisor: 86400, unit: 'day' },
  { max: 2629800, divisor: 604800, unit: 'week' },
  { max: 31557600, divisor: 2629800, unit: 'month' },
  { max: Infinity, divisor: 31557600, unit: 'year' },
]

const rtf = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' })

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Waktu tidak tersedia'
  const ts = Date.parse(iso)
  if (Number.isNaN(ts)) return 'Waktu tidak tersedia'
  const diffSec = Math.round((ts - Date.now()) / 1000)
  const abs = Math.abs(diffSec)
  if (abs < 15) return 'Baru saja'
  for (const u of UNITS) {
    if (abs < u.max) {
      const val = Math.round(diffSec / u.divisor)
      return rtf.format(val, u.unit)
    }
  }
  return 'Baru saja'
}
