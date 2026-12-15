import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BarChart3 } from 'lucide-react'
import { useUI } from '../../context/UIContext'

export interface YouthDpdDatum {
  id: string
  name: string
  shortName: string
  count: number
  ownerCount: number
  penerusCount: number
  sharePct: number
}

interface TooltipPayloadItem {
  payload: YouthDpdDatum
}

function CustomYouthTooltip({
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
        <span className="text-slate-500 dark:text-slate-400">Total Youth</span>
        <span className="text-base font-bold text-slate-900 dark:text-white">
          {d.count.toLocaleString('id-ID')}{' '}
          <span className="text-[11px] font-medium text-gold-600 dark:text-gold-300">
            ({d.sharePct.toFixed(1)}%)
          </span>
        </span>
      </div>
      <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#0D6E62] dark:bg-[#2DD4BF]" /> Pengusaha / Owner &amp; Studio
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{d.ownerCount}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#D4A338]" /> Generasi Penerus &amp; Perintis
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{d.penerusCount}</span>
        </div>
      </div>
    </div>
  )
}

interface Props {
  data: YouthDpdDatum[]
  loading: boolean
  selectedDpdId: string
  onSelectDpd: (dpdId: string) => void
}

export default function YouthDpdChart({ data, loading, selectedDpdId, onSelectDpd }: Props) {
  const { dark } = useUI()

  const axisTextColor = dark ? '#e2e8f0' : '#334155'
  const mutedAxisColor = dark ? '#94a3b8' : '#64748b'
  const valueLabelColor = dark ? '#f8fafc' : '#0f172a'
  const gridColor = dark ? '#1F3834' : '#e2e8f0'
  const cursorFill = dark ? 'rgba(45, 212, 191, 0.08)' : 'rgba(13, 110, 98, 0.06)'

  // Tinggi adaptif agar setiap batang horizontal selalu lega dan mudah dibaca
  const chartHeight = Math.max(240, Math.min(540, data.length * 34 + 36))

  // Ruang ekstra di ujung kanan sumbu X agar label angka permanen batang terpanjang tidak terpotong
  const maxCount = data.reduce((max, item) => Math.max(max, item.count), 0)
  const xDomainMax = maxCount > 0 ? Math.max(maxCount + 3, Math.ceil(maxCount * 1.18)) : 5

  return (
    <div className="card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#D4A338]" />
            <h2 className="text-base font-bold text-navy dark:text-white">
              Distribusi Anggota Youth HIMKI per DPD
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Diurutkan dari wilayah terbanyak. Klik batang DPD untuk menyaring tabel direktori Youth di bawah.
          </p>
        </div>
        {selectedDpdId && (
          <button
            type="button"
            onClick={() => onSelectDpd('')}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-[#1F3834] dark:text-slate-300 dark:hover:bg-[#1F3834]"
          >
            Tampilkan Semua DPD
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-[#0D1917]" />
      ) : data.length === 0 ? (
        <div className="flex h-52 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Belum ada data sebaran wilayah DPD untuk divisualisasikan.
        </div>
      ) : (
        <div style={{ height: chartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 44, left: 8, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridColor} />
              <XAxis
                type="number"
                allowDecimals={false}
                domain={[0, xDomainMax]}
                tick={{ fill: mutedAxisColor, fontSize: 11 }}
                axisLine={{ stroke: gridColor }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={150}
                interval={0}
                tick={{ fill: axisTextColor, fontSize: 11, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomYouthTooltip />} cursor={{ fill: cursorFill }} />
              <Bar
                dataKey="count"
                radius={[0, 6, 6, 0]}
                barSize={20}
                className="cursor-pointer"
                onClick={(barData) => {
                  const payload = barData?.payload as YouthDpdDatum | undefined
                  if (payload?.id) {
                    onSelectDpd(selectedDpdId === payload.id ? '' : payload.id)
                  }
                }}
              >
                {data.map((entry) => {
                  const isSelected = Boolean(selectedDpdId && entry.id === selectedDpdId)
                  const fill = isSelected ? '#D4A338' : dark ? '#2DD4BF' : '#0D6E62'
                  return <Cell key={entry.id} fill={fill} />
                })}
                <LabelList
                  dataKey="count"
                  position="right"
                  offset={8}
                  formatter={(value: unknown) =>
                    typeof value === 'number' ? value.toLocaleString('id-ID') : String(value ?? '')
                  }
                  style={{
                    fill: valueLabelColor,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0D6E62] dark:bg-[#2DD4BF]" />
          Jumlah Anggota Youth per DPD
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#D4A338]" />
          DPD Terfilter
        </span>
      </div>
    </div>
  )
}
