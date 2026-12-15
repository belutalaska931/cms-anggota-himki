import { useState } from 'react'
import { UserCheck, UserX } from 'lucide-react'
import { FALLBACK_LOGO } from '../../lib/mask'
import { calculateMemberCompleteness } from '../../utils/completeness'
import type { CompletenessInput } from '../../utils/completeness'
import type { RiwayatPartisipasiItem, SkalaUsaha, StatusIuran, StatusKeanggotaan } from '../../types/anggota'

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

export function AccountActivationBadge({ userId }: { userId?: string | null }) {
  const isActivated = Boolean(userId && userId.trim())
  return isActivated ? (
    <span
      title="Perusahaan ini sudah mengaktifkan akun Portal Mandiri Anggota"
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-500/15 dark:text-emerald-300"
    >
      <UserCheck className="h-3 w-3 shrink-0" />
      Akun Aktif
    </span>
  ) : (
    <span
      title="Perusahaan ini belum mengaktifkan akun Portal Mandiri Anggota"
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
    >
      <UserX className="h-3 w-3 shrink-0" />
      Belum Aktivasi
    </span>
  )
}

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

export function normalizeRiwayatPartisipasi(raw: unknown): RiwayatPartisipasiItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `part-${idx}`,
      kategori: typeof item.kategori === 'string' ? item.kategori.trim() : '',
      tahun: Number.isFinite(Number(item.tahun)) ? Math.round(Number(item.tahun)) : new Date().getFullYear(),
      keterangan: typeof item.keterangan === 'string' ? item.keterangan.trim() : '',
    }))
    .filter((item) => item.kategori.length > 0)
    .sort((a, b) => b.tahun - a.tahun || a.kategori.localeCompare(b.kategori))
}

const iuranStyle: Record<StatusIuran, string> = {
  Lunas: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-500/15 dark:text-emerald-300',
  'Menunggu Pembayaran':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-500/15 dark:text-amber-300',
  Menunggak: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-500/15 dark:text-rose-300',
  'Belum Terdata':
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
}

export function IuranBadge({
  status,
  tahun,
  hideWhenEmpty = false,
}: {
  status?: StatusIuran | null
  tahun?: number | null
  hideWhenEmpty?: boolean
}) {
  const effective: StatusIuran = status && status in iuranStyle ? status : 'Belum Terdata'
  if (hideWhenEmpty && effective === 'Belum Terdata') return null
  const label = tahun ? `Iuran ${effective} (${tahun})` : `Iuran ${effective}`
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${iuranStyle[effective]}`}
    >
      {label}
    </span>
  )
}

function shortProgramName(kategori: string): string {
  if (kategori === 'Trade Expo Indonesia (TEI)') return 'TEI'
  if (kategori === 'Misi Dagang / Pameran Luar Negeri') return 'Misi Dagang'
  if (kategori === 'Kurasi / PKE LPEI') return 'Kurasi/LPEI'
  return kategori
}

export function ProgramBadges({
  items,
  max = 2,
}: {
  items?: RiwayatPartisipasiItem[] | null
  max?: number
}) {
  const list = normalizeRiwayatPartisipasi(items)
  if (list.length === 0) return null
  const visible = list.slice(0, max)
  const rest = list.length - visible.length
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      {visible.map((p) => (
        <span
          key={p.id}
          title={`${p.kategori} (${p.tahun})${p.keterangan ? ` · ${p.keterangan}` : ''}`}
          className="inline-flex items-center rounded-full bg-[#D4A338]/15 px-2 py-0.5 text-[10px] font-semibold text-[#7E5918] dark:bg-[#D4A338]/20 dark:text-[#EED48E]"
        >
          {shortProgramName(p.kategori)} {p.tahun}
        </span>
      ))}
      {rest > 0 && (
        <span
          title={list
            .slice(max)
            .map((p) => `${p.kategori} (${p.tahun})`)
            .join(', ')}
          className="inline-flex items-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#1F3834] dark:text-slate-300"
        >
          +{rest}
        </span>
      )}
    </div>
  )
}
