import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useUI } from '../../context/UIContext'
import type { BadanUsaha, SkalaUsaha } from '../../types/anggota'

export interface DpdStatItem {
  id: string
  name: string
  shortName: string
  total: number
  aktif: number
  pending: number
  nonAktif: number
  sharePct: number
  skala: Record<SkalaUsaha, number>
  badan: Record<BadanUsaha, number>
  isUserDpd?: boolean
}

interface TooltipPayloadItem {
  payload: DpdStatItem
}

function CustomDpdTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: TooltipPayloadItem[]
}) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="min-w-[210px] rounded-xl border border-slate-200 bg-white/95 p-3.5 text-xs shadow-xl backdrop-blur dark:border-[#1F3834] dark:bg-[#132421]/95">
      <div className="font-bold text-navy dark:text-[#2DD4BF]">{d.name}</div>
      <div className="mt-1 flex items-baseline justify-between border-b border-slate-100 pb-2 dark:border-[#1F3834]">
        <span className="text-slate-500 dark:text-slate-400">Total Anggota</span>
        <span className="text-base font-bold text-slate-900 dark:text-white">
          {d.total.toLocaleString('id-ID')}{' '}
          <span className="text-[11px] font-medium text-gold-600 dark:text-gold-300">
            ({d.sharePct.toFixed(1)}%)
          </span>
        </span>
      </div>
      <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Aktif
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{d.aktif}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> Pending Verifikasi
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{d.pending}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Non-Aktif
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{d.nonAktif}</span>
        </div>
      </div>
    </div>
  )
}

interface Props {
  data: DpdStatItem[]
  loading: boolean
  selectedDpdId: string | null
  onSelectDpd: (id: string | null) => void
}

export default function DpdBarChart({ data, loading, selectedDpdId, onSelectDpd }: Props) {
  const { dark } = useUI()

  const axisTextColor = dark ? '#cbd5e1' : '#334155'
  const mutedAxisColor = dark ? '#94a3b8' : '#64748b'
  const gridColor = dark ? '#1F3834' : '#e2e8f0'
  const cursorFill = dark ? 'rgba(45, 212, 191, 0.08)' : 'rgba(13, 110, 98, 0.06)'

  const getBarColor = (entry: DpdStatItem) => {
    if (selectedDpdId && entry.id === selectedDpdId) return '#D4A338'
    return dark ? '#2DD4BF' : '#0D6E62'
  }

  return (
    <div className="card flex flex-col p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-navy dark:text-white">
            Perbandingan Jumlah Anggota per 18 DPD
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Diurutkan dari anggota terbanyak ke tersedikit. Klik batang DPD untuk menyorot lokasi pada peta di atas.
          </p>
        </div>
        {selectedDpdId && (
          <button
            type="button"
            onClick={() => onSelectDpd(null)}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:text-slate-300 dark:hover:bg-[#1F3834]"
          >
            Hapus Sorotan
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex h-[340px] items-center justify-center">
          <div className="h-64 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-[#0D1917]" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex h-[280px] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Belum ada data wilayah DPD untuk divisualisasikan.
        </div>
      ) : (
        <div className="h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 16, left: -10, bottom: 72 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="shortName"
                interval={0}
                angle={-35}
                textAnchor="end"
                height={76}
                tick={{ fill: axisTextColor, fontSize: 11, fontWeight: 500 }}
                axisLine={{ stroke: gridColor }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: mutedAxisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomDpdTooltip />} cursor={{ fill: cursorFill }} />
              <Bar
                dataKey="total"
                radius={[6, 6, 0, 0]}
                maxBarSize={34}
                className="cursor-pointer"
                onClick={(barData) => {
                  const payload = barData?.payload as DpdStatItem | undefined
                  if (payload?.id) {
                    onSelectDpd(selectedDpdId === payload.id ? null : payload.id)
                  }
                }}
              >
                {data.map((entry) => (
                  <Cell key={entry.id} fill={getBarColor(entry)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0D6E62] dark:bg-[#2DD4BF]" />
          Jumlah Anggota DPD
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#D4A338]" />
          DPD Terpilih / Disorot
        </span>
      </div>
    </div>
  )
}
