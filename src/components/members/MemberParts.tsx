import { useState } from 'react'
import { FALLBACK_LOGO } from '../../lib/mask'
import { calculateMemberCompleteness } from '../../utils/completeness'
import type { CompletenessInput } from '../../utils/completeness'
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

export const EksporBadge = ({ isEkspor }: { isEkspor?: boolean | null }) =>
  isEkspor ? (
    <span className="inline-block whitespace-nowrap rounded-full border border-[#0D6E62]/30 bg-[#0D6E62]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0D6E62] dark:border-[#2DD4BF]/30 dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
      Eksportir
    </span>
  ) : (
    <span className="inline-block whitespace-nowrap rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
      Lokal
    </span>
  )

export function formatUsd(value?: number | null): string {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n) || n <= 0) return 'USD $0'
  return `USD $${Math.round(n).toLocaleString('id-ID')}`
}

export function CompletenessMiniBar({ member }: { member: CompletenessInput }) {
  const { score, missing } = calculateMemberCompleteness(member)
  const isComplete = score >= 80
  const isMid = score >= 50 && score < 80

  const barCls = isComplete
    ? 'bg-[#0D6E62] dark:bg-[#2DD4BF]'
    : isMid
      ? 'bg-[#D4A338]'
      : 'bg-rose-500'
  const textCls = isComplete
    ? 'text-[#0D6E62] dark:text-[#2DD4BF]'
    : isMid
      ? 'text-amber-700 dark:text-amber-300'
      : 'text-rose-600 dark:text-rose-400'

  const tooltip =
    missing.length > 0
      ? `Kelengkapan ${score}% · Belum lengkap: ${missing.join(', ')}`
      : `Kelengkapan ${score}% · Data lengkap`

  return (
    <div title={tooltip} className="mt-1.5 flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 dark:bg-[#0D1917]">
        <div className={`h-full rounded-full ${barCls}`} style={{ width: `${score}%` }} />
      </div>
      <span className={`text-[11px] font-bold ${textCls}`}>{score}%</span>
    </div>
  )
}
