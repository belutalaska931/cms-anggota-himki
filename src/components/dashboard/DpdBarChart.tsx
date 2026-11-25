import { useState } from 'react'
import { BarChart3, AlignLeft } from 'lucide-react'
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

export interface DpdStatItem {
  id: string
  name: string
  shortName: string
  total: number
  aktif: number
  pending: number
  nonAktif: number
  sharePct: number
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
    <div className="min-w-[210px] rounded-xl border border-slate-200 bg-white/95 p-3.5 text-xs shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="font-bold text-navy dark:text-white">{d.name}</div>
      <div className="mt-1 flex items-baseline justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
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
  isScopedDpd: boolean
}

export default function DpdBarChart({ data, loading, isScopedDpd }: Props) {
  const { dark } = useUI()
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal')

  const axisTextColor = dark ? '#cbd5e1' : '#334155'
  const mutedAxisColor = dark ? '#94a3b8' : '#64748b'
  const gridColor = dark ? '#1e293b' : '#e2e8f0'
  const cursorFill = dark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 44, 89, 0.05)'

  const getBarColor = (entry: DpdStatItem, index: number) => {
    if (entry.isUserDpd) return '#C59B27'
    if (index === 0 && entry.total > 0) return '#C59B27'
    if (index < 3 && entry.total > 0) return dark ? '#D1A93A' : '#173F75'
    return dark ? '#4A74BE' : '#0F2C59'
  }

  const chartHeight = orientation === 'horizontal' ? Math.max(420, data.length * 28 + 40) : 380

  return (
    <div className="card flex flex-col p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-navy dark:text-white">
            Distribusi Anggota per DPD
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {isScopedDpd
              ? 'Menampilkan cakupan wilayah DPD Anda (diurutkan terbanyak ke tersedikit)'
              : `Diurutkan dari DPD dengan anggota terbanyak ke tersedikit (${data.length || 18} wilayah)`}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-800/60">
          <button
            type="button"
            onClick={() => setOrientation('horizontal')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
              orientation === 'horizontal'
                ? 'bg-white text-navy shadow-sm dark:bg-slate-900 dark:text-gold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <AlignLeft className="h-3.5 w-3.5" />
            Horizontal
          </button>
          <button
            type="button"
            onClick={() => setOrientation('vertical')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
              orientation === 'vertical'
                ? 'bg-white text-navy shadow-sm dark:bg-slate-900 dark:text-gold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Vertikal
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex h-[380px] items-center justify-center">
          <div className="h-64 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex h-[320px] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Belum ada data wilayah DPD untuk divisualisasikan.
        </div>
      ) : (
        <div style={{ height: chartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            {orientation === 'horizontal' ? (
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: mutedAxisColor, fontSize: 11 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={135}
                  tick={{ fill: axisTextColor, fontSize: 12, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomDpdTooltip />} cursor={{ fill: cursorFill }} />
                <Bar dataKey="total" radius={[0, 6, 6, 0]} maxBarSize={20}>
                  {data.map((entry, idx) => (
                    <Cell key={entry.id} fill={getBarColor(entry, idx)} />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <BarChart
                data={data}
                margin={{ top: 8, right: 12, left: -12, bottom: 68 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="shortName"
                  interval={0}
                  angle={-38}
                  textAnchor="end"
                  height={72}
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
                <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={32}>
                  {data.map((entry, idx) => (
                    <Cell key={entry.id} fill={getBarColor(entry, idx)} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-gold" />
          {isScopedDpd ? 'DPD Anda' : 'DPD Terbanyak'}
        </span>
        {!isScopedDpd && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-navy dark:bg-navy-400" />
            Wilayah DPD Lainnya
          </span>
        )}
      </div>
    </div>
  )
}
