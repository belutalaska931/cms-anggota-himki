import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, Wrench } from 'lucide-react'
import type { TiketPrioritas, TiketStatus } from '../../types/helpdesk'

const STATUS_STYLE: Record<TiketStatus, string> = {
  'Menunggu Respon DPD':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-500/15 dark:text-amber-300',
  'Ditangani DPD':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/70 dark:bg-sky-500/15 dark:text-sky-300',
  'Dieskalasi ke DPP':
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-500/15 dark:text-rose-300',
  'Ditangani DPP':
    'border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-800/70 dark:bg-purple-500/15 dark:text-purple-300',
  Selesai:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-500/15 dark:text-emerald-300',
}

export function TiketStatusBadge({ status }: { status: TiketStatus }) {
  const Icon =
    status === 'Selesai'
      ? CheckCircle2
      : status === 'Dieskalasi ke DPP'
        ? ShieldAlert
        : status === 'Ditangani DPD' || status === 'Ditangani DPP'
          ? Wrench
          : Clock

  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        STATUS_STYLE[status] ?? STATUS_STYLE['Menunggu Respon DPD']
      }`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {status}
    </span>
  )
}

export function TiketPrioritasBadge({ prioritas }: { prioritas: TiketPrioritas }) {
  if (prioritas === 'Mendesak') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
        <AlertTriangle className="h-3 w-3 shrink-0" />
        Mendesak
      </span>
    )
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#1F3834] dark:text-slate-300">
      Normal
    </span>
  )
}

const TIMELINE_STEPS = [
  { key: 'wait', label: 'Menunggu Respon DPD' },
  { key: 'dpd', label: 'Ditangani DPD' },
  { key: 'dpp', label: 'Dieskalasi ke DPP' },
  { key: 'done', label: 'Selesai' },
] as const

function statusToStepIndex(status: TiketStatus): number {
  if (status === 'Menunggu Respon DPD') return 0
  if (status === 'Ditangani DPD') return 1
  if (status === 'Dieskalasi ke DPP' || status === 'Ditangani DPP') return 2
  return 3
}

/** Visual pelacakan status 4 tahap: Menunggu Respon DPD -> Ditangani DPD -> Dieskalasi ke DPP -> Selesai */
export function TiketTimeline({ status }: { status: TiketStatus }) {
  const activeIdx = statusToStepIndex(status)

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {TIMELINE_STEPS.map((step, idx) => {
        const done = idx < activeIdx || (idx === activeIdx && status === 'Selesai')
        const current = idx === activeIdx && status !== 'Selesai'
        const displayLabel =
          idx === 2 && status === 'Ditangani DPP' ? 'Ditangani DPP Pusat' : step.label

        return (
          <div
            key={step.key}
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${
              done
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-500/15 dark:text-emerald-300'
                : current
                  ? status === 'Dieskalasi ke DPP'
                    ? 'border-rose-300 bg-rose-50 text-rose-700 ring-1 ring-rose-300/60 dark:border-rose-800 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'border-[#0D6E62] bg-teal-50/80 text-[#08473F] ring-1 ring-[#0D6E62]/30 dark:border-[#2DD4BF] dark:bg-teal-500/15 dark:text-[#2DD4BF]'
                  : 'border-slate-200 bg-slate-50/60 text-slate-400 dark:border-[#1F3834] dark:bg-[#0D1917]/50 dark:text-slate-500'
            }`}
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                done
                  ? 'bg-emerald-600 text-white'
                  : current
                    ? status === 'Dieskalasi ke DPP'
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#0D6E62] text-white dark:bg-[#D4A338] dark:text-[#08473F]'
                    : 'bg-slate-200 text-slate-500 dark:bg-[#1F3834] dark:text-slate-400'
              }`}
            >
              {done ? '✓' : idx + 1}
            </span>
            <span className="truncate">{displayLabel}</span>
          </div>
        )
      })}
    </div>
  )
}
