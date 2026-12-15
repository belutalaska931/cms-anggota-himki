import { Instagram, MessageCircle } from 'lucide-react'
import { maskPhone } from '../../lib/mask'
import {
  buildInstagramUrl,
  buildWhatsappUrl,
  normalizeInstagramHandle,
  normalizeYouthKategori,
} from '../../types/youth'
import type { YouthKategoriPeran } from '../../types/youth'

const KATEGORI_STYLES: Record<YouthKategoriPeran, string> = {
  'Pengusaha / Owner':
    'bg-teal-100 text-[#08473F] ring-teal-200 dark:bg-[#0D6E62]/30 dark:text-[#2DD4BF] dark:ring-[#2DD4BF]/30',
  'Generasi Penerus / Afiliasi':
    'bg-amber-100 text-amber-900 ring-amber-200 dark:bg-[#D4A338]/20 dark:text-[#EED48E] dark:ring-[#D4A338]/30',
  'Pengusaha / Studio':
    'bg-indigo-100 text-indigo-800 ring-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-400/30',
  'Calon Wirausaha / Perintis':
    'bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/30',
  'Akademisi / Profesional':
    'bg-sky-100 text-sky-800 ring-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-400/30',
  'Anggota Youth':
    'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
}

export function YouthKategoriBadge({ value }: { value?: string | null }) {
  const normalized = normalizeYouthKategori(value)
  const label = (value ?? '').trim() || normalized
  const style = KATEGORI_STYLES[normalized]
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${style}`}
    >
      {label}
    </span>
  )
}

export function YouthAvatar({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0D6E62] to-[#08473F] text-xs font-bold text-[#F7E9C4] shadow-sm dark:from-[#D4A338] dark:to-[#A2741F] dark:text-[#08473F]">
      {initials || 'Y'}
    </div>
  )
}

export function YouthContactLinks({
  whatsapp,
  instagram,
  privacy,
}: {
  whatsapp?: string | null
  instagram?: string | null
  privacy?: boolean
}) {
  const waUrl = buildWhatsappUrl(whatsapp)
  const igHandle = normalizeInstagramHandle(instagram)
  const igUrl = buildInstagramUrl(instagram)
  const displayWa = whatsapp?.trim() ? (privacy ? maskPhone(whatsapp) : whatsapp.trim()) : null

  if (!waUrl && !igUrl) {
    return <span className="text-xs text-slate-400 dark:text-slate-500">-</span>
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {waUrl && displayWa && (
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Hubungi via WhatsApp (${waUrl.replace('https://', '')})`}
          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 transition hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30 dark:hover:bg-emerald-500/25"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-[130px] truncate">{displayWa}</span>
        </a>
      )}
      {igUrl && igHandle && (
        <a
          href={igUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Buka Instagram @${igHandle}`}
          className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-1 text-[11px] font-semibold text-pink-700 ring-1 ring-inset ring-pink-200 transition hover:bg-pink-100 dark:bg-pink-500/15 dark:text-pink-300 dark:ring-pink-500/30 dark:hover:bg-pink-500/25"
        >
          <Instagram className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-[125px] truncate">@{igHandle}</span>
        </a>
      )}
    </div>
  )
}
