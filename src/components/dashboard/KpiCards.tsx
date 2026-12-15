import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowUpRight, Building2, CheckCircle2, Layers, UserCheck } from 'lucide-react'

interface Props {
  total: number
  active: number
  umkm: number
  ukm: number
  pending: number
  scopeLabel: string
  loading: boolean
}

function SkeletonValue() {
  return <div className="mt-2 h-8 w-24 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
}

export default function KpiCards({ total, active, umkm, ukm, pending, scopeLabel, loading }: Props) {
  const activePct = total > 0 ? ((active / total) * 100).toFixed(1) : '0.0'
  const umkmUkm = umkm + ukm
  const umkmUkmPct = total > 0 ? ((umkmUkm / total) * 100).toFixed(1) : '0.0'
  const fmt = (n: number) => n.toLocaleString('id-ID')

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Total Anggota Terdaftar */}
      <div className="card relative overflow-hidden p-5">
        <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: 'var(--accent-primary)' }} />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Anggota Terdaftar
            </p>
            {loading ? (
              <SkeletonValue />
            ) : (
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{fmt(total)}</p>
            )}
          </div>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Building2 className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {scopeLabel}
          </span>
        </div>
      </div>

      {/* 2. Total Anggota Aktif */}
      <div className="card relative overflow-hidden p-5">
        <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Anggota Aktif
            </p>
            {loading ? (
              <SkeletonValue />
            ) : (
              <div className="mt-2 flex items-baseline gap-2">
                <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{fmt(active)}</p>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  {activePct}%
                </span>
              </div>
            )}
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <UserCheck className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${Math.min(100, total > 0 ? (active / total) * 100 : 0)}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {activePct}% berstatus aktif dari total anggota
          </p>
        </div>
      </div>

      {/* 3. Komposisi UMKM & UKM */}
      <div className="card relative overflow-hidden p-5">
        <div className="absolute inset-x-0 top-0 h-1 bg-gold" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Komposisi UMKM &amp; UKM
            </p>
            {loading ? (
              <SkeletonValue />
            ) : (
              <div className="mt-2 flex items-baseline gap-2">
                <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{fmt(umkmUkm)}</p>
                <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs font-semibold text-gold-700 dark:bg-gold/20 dark:text-gold-200">
                  {umkmUkmPct}%
                </span>
              </div>
            )}
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-600 dark:bg-gold/15 dark:text-gold-300">
            <Layers className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            UMKM: <strong className="text-slate-700 dark:text-slate-200">{fmt(umkm)}</strong>
          </span>
          <span className="text-slate-300 dark:text-slate-700">•</span>
          <span>
            UKM: <strong className="text-slate-700 dark:text-slate-200">{fmt(ukm)}</strong>
          </span>
        </div>
      </div>

      {/* 4. Menunggu Verifikasi (Clickable -> /anggota?status=Pending Verifikasi) */}
      <Link
        to="/anggota?status=Pending%20Verifikasi"
        className={`card group relative block overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-gold/60 ${
          pending > 0
            ? 'border-amber-300/90 dark:border-amber-700/70'
            : ''
        }`}
      >
        <div className={`absolute inset-x-0 top-0 h-1 ${pending > 0 ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'}`} />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Menunggu Verifikasi
            </p>
            {loading ? (
              <SkeletonValue />
            ) : (
              <div className="mt-2 flex items-center gap-2.5">
                <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{fmt(pending)}</p>
                {pending > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                    Perlu Verifikasi
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    Terverifikasi
                  </span>
                )}
              </div>
            )}
          </div>
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
              pending > 0
                ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>
        <div
          className="mt-4 flex items-center justify-between text-xs font-medium group-hover:underline"
          style={{ color: 'var(--accent-text)' }}
        >
          <span>Lihat daftar Pending Verifikasi</span>
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </div>
      </Link>
    </div>
  )
}
