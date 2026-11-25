import { useState } from 'react'
import { FALLBACK_LOGO } from '../../lib/mask'
import type { SkalaUsaha, StatusKeanggotaan } from '../../types/anggota'

export function CompanyLogo({ url, name, size = 40 }: { url: string | null; name: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  return (
    <img
      src={!url || failed ? FALLBACK_LOGO : url}
      alt={`Logo ${name}`}
      onError={() => setFailed(true)}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5 dark:border-slate-700"
    />
  )
}

const skalaStyle: Record<SkalaUsaha, string> = {
  UMKM: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  UKM: 'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300',
  Menengah: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  'PT Besar': 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300',
}
const statusStyle: Record<StatusKeanggotaan, string> = {
  Aktif: 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300',
  'Non-Aktif': 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  'Pending Verifikasi': 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
}
const base = 'inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold'

export const SkalaBadge = ({ value }: { value: SkalaUsaha }) => (
  <span className={`${base} ${skalaStyle[value] ?? ''}`}>{value}</span>
)
export const StatusBadge = ({ value }: { value: StatusKeanggotaan }) => (
  <span className={`${base} ${statusStyle[value] ?? ''}`}>{value}</span>
)
