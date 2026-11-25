import { useState } from 'react'
import { Globe, MapPin } from 'lucide-react'
import { CompanyLogo, formatUsd } from '../members/MemberParts'
import { formatCompanyName } from '../../lib/formatCompany'
import type { BadanUsaha } from '../../types/anggota'

export interface ExporterRow {
  id: string
  nomor_anggota: string
  nama_perusahaan: string
  badan_usaha: BadanUsaha
  dpd_id: string
  logo_url: string | null
  negara_tujuan_ekspor: string[]
  nilai_ekspor_usd: number
}

interface Props {
  items: ExporterRow[]
  dpdName: (id: string) => string
  scopeLabel: string
  totalUsd: number
  loading: boolean
}

export default function ExportersTableWidget({ items, dpdName, scopeLabel, totalUsd, loading }: Props) {
  const [showAll, setShowAll] = useState(false)
  const visible = showAll ? items : items.slice(0, 10)

  return (
    <div className="card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#08473F] dark:text-[#2DD4BF]">
            <Globe className="h-4 w-4" />
            Rincian Anggota Eksportir
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Diurutkan dari nilai ekspor terbesar · Cakupan: <strong>{scopeLabel}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 font-semibold text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-[#2DD4BF]">
            {items.length.toLocaleString('id-ID')} Eksportir
          </span>
          <span className="rounded-full bg-[#D4A338]/20 px-3 py-1 font-bold text-[#7E5918] dark:bg-[#D4A338]/25 dark:text-[#EED48E]">
            Total: {formatUsd(totalUsd)} / thn
          </span>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-[#0D1917]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
          Belum ada anggota berstatus Eksportir pada cakupan wilayah ini.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-[#1F3834]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F7F8F6] text-xs uppercase text-slate-500 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Perusahaan</th>
                  <th className="px-4 py-3">DPD</th>
                  <th className="px-4 py-3">Negara Tujuan Ekspor</th>
                  <th className="px-4 py-3 text-right">Nilai Rata-rata Ekspor / Thn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1F3834]">
                {visible.map((m) => {
                  const displayName = formatCompanyName(m.nama_perusahaan, m.badan_usaha)
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-[#0D1917]/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <CompanyLogo url={m.logo_url} name={displayName} size={34} />
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">{displayName}</div>
                            <div className="text-[11px] text-slate-400">{m.nomor_anggota}</div>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#0D6E62] dark:text-[#2DD4BF]" />
                          {dpdName(m.dpd_id)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex max-w-md flex-wrap gap-1.5">
                          {m.negara_tujuan_ekspor.length > 0 ? (
                            m.negara_tujuan_ekspor.map((country) => (
                              <span
                                key={country}
                                className="rounded-full border border-[#0D6E62]/20 bg-teal-50/70 px-2 py-0.5 text-[11px] font-medium text-[#08473F] dark:border-[#2DD4BF]/25 dark:bg-teal-500/15 dark:text-[#2DD4BF]"
                              >
                                {country}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-[#0D6E62] dark:text-[#2DD4BF]">
                        {formatUsd(m.nilai_ekspor_usd)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {items.length > 10 && (
            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="text-xs font-semibold text-[#0D6E62] hover:underline dark:text-[#2DD4BF]"
              >
                {showAll ? 'Tampilkan 10 teratas saja' : `Tampilkan seluruh ${items.length} eksportir`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
