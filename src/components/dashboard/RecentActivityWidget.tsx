import { Link } from 'react-router-dom'
import { ArrowRight, Clock, MapPin } from 'lucide-react'
import { CompanyLogo, StatusBadge } from '../members/MemberParts'
import { formatCompanyName } from '../../lib/formatCompany'
import { formatRelativeTime } from '../../lib/relativeTime'
import type { Anggota } from '../../types/anggota'

interface Props {
  items: Anggota[]
  dpdName: (id: string) => string
  loading: boolean
}

export default function RecentActivityWidget({ items, dpdName, loading }: Props) {
  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-navy dark:text-white">Aktivitas Keanggotaan Terbaru</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            5 data anggota yang paling baru ditambahkan atau diperbarui
          </p>
        </div>
        <Link
          to="/anggota"
          className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-navy transition hover:bg-navy-50 dark:text-gold dark:hover:bg-slate-800"
        >
          Semua Anggota <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
              <div className="h-10 w-10 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-44 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-32 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Belum ada aktivitas anggota terbaru.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((m) => {
            const ts = m.updated_at || m.created_at
            const isUpdated = Boolean(m.updated_at && m.created_at && m.updated_at !== m.created_at)
            return (
              <li
                key={m.id}
                className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <CompanyLogo url={m.logo_url} name={m.nama_perusahaan} size={42} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {formatCompanyName(m.nama_perusahaan, m.badan_usaha)}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-medium text-navy dark:text-gold-300">
                        <MapPin className="h-3 w-3" />
                        {dpdName(m.dpd_id)}
                      </span>
                      <span>No. {m.nomor_anggota}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {isUpdated ? 'Diperbarui' : 'Ditambahkan'} {formatRelativeTime(ts)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 pl-[56px] sm:pl-0">
                  <StatusBadge value={m.status_keanggotaan} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
