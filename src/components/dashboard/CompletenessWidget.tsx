import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ClipboardCheck, AlertCircle } from 'lucide-react'

interface Props {
  averageScore: number
  completeCount: number
  incompleteCount: number
  total: number
  scopeLabel: string
  loading: boolean
}

export default function CompletenessWidget({
  averageScore,
  completeCount,
  incompleteCount,
  total,
  scopeLabel,
  loading,
}: Props) {
  const barColor =
    averageScore >= 80
      ? 'bg-gradient-to-r from-[#0D6E62] to-[#2DD4BF]'
      : averageScore >= 50
        ? 'bg-gradient-to-r from-[#D4A338] to-[#E3BC5A]'
        : 'bg-gradient-to-r from-rose-500 to-amber-500'

  return (
    <div className="card relative overflow-hidden p-5">
      <div className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: 'var(--accent-primary)' }} />
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold" style={{ color: 'var(--accent-text)' }}>
                Skor Kelengkapan Data Anggota
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#0D1917] dark:text-slate-300">
                {scopeLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Rata-rata kelengkapan 10 atribut utama (identitas, alamat, kontak PIC, &amp; profil digital).
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-2 lg:max-w-md">
          {loading ? (
            <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-[#0D1917]" />
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  {averageScore}%
                </span>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Lengkap (≥80%): {completeCount.toLocaleString('id-ID')}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Perlu Dilengkapi: {incompleteCount.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0D1917]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${averageScore < 80 ? barColor : ''}`}
                  style={{
                    width: `${Math.min(100, Math.max(0, averageScore))}%`,
                    ...(averageScore >= 80 ? { backgroundColor: 'var(--accent-primary)' } : {}),
                  }}
                />
              </div>
              {total === 0 && (
                <span className="text-[11px] text-slate-400">Belum ada data anggota pada cakupan ini.</span>
              )}
            </>
          )}
        </div>

        <Link
          to="/members?filter=incomplete"
          className="btn-primary shrink-0 justify-center whitespace-nowrap text-xs"
        >
          Lengkapi Data Sekarang
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  )
}
