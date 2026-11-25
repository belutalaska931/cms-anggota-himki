import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useUI } from '../../context/UIContext'

export interface DonutSlice {
  name: string
  value: number
  color: string
}

interface TooltipPayloadItem {
  payload: DonutSlice & { pct: number }
}

function CustomDonutTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: TooltipPayloadItem[]
}) {
  if (!active || !payload?.length) return null
  const item = payload[0].payload
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
        <span>{item.name}</span>
      </div>
      <div className="mt-1 text-slate-600 dark:text-slate-300">
        <strong className="text-slate-900 dark:text-white">{item.value.toLocaleString('id-ID')}</strong> anggota (
        {item.pct.toFixed(1)}%)
      </div>
    </div>
  )
}

function DonutCard({
  title,
  subtitle,
  slices,
  total,
  loading,
}: {
  title: string
  subtitle: string
  slices: DonutSlice[]
  total: number
  loading: boolean
}) {
  const { dark } = useUI()
  const enriched = slices.map((s) => ({
    ...s,
    pct: total > 0 ? (s.value / total) * 100 : 0,
  }))
  const nonZero = enriched.filter((s) => s.value > 0)

  return (
    <div className="card flex flex-col p-5">
      <div className="mb-3">
        <h2 className="text-base font-bold text-navy dark:text-white">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>

      {loading ? (
        <div className="flex h-56 items-center justify-center">
          <div className="h-40 w-40 animate-pulse rounded-full border-[18px] border-slate-200 dark:border-slate-800" />
        </div>
      ) : total === 0 ? (
        <div className="flex h-56 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Belum ada data anggota.
        </div>
      ) : (
        <div className="relative h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nonZero}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={58}
                outerRadius={84}
                paddingAngle={nonZero.length > 1 ? 3 : 0}
                stroke={dark ? '#0f172a' : '#ffffff'}
                strokeWidth={2}
              >
                {nonZero.map((s) => (
                  <Cell key={s.name} fill={s.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomDonutTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          {/* Center Total Label */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold leading-none text-slate-900 dark:text-white">
              {total.toLocaleString('id-ID')}
            </span>
            <span className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Anggota
            </span>
          </div>
        </div>
      )}

      {/* High-contrast Legend Table */}
      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {enriched.map((s) => (
          <div
            key={s.name}
            className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-slate-800/60"
          >
            <span className="flex min-w-0 items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="truncate">{s.name}</span>
            </span>
            <span className="ml-2 shrink-0 font-semibold text-slate-900 dark:text-white">
              {s.value}{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                ({s.pct.toFixed(0)}%)
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

interface Props {
  skalaSlices: DonutSlice[]
  badanSlices: DonutSlice[]
  total: number
  loading: boolean
}

export default function CompositionDonuts({ skalaSlices, badanSlices, total, loading }: Props) {
  return (
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-1">
      <DonutCard
        title="Proporsi Skala Usaha"
        subtitle="Komposisi UMKM, UKM, Menengah, dan PT Besar"
        slices={skalaSlices}
        total={total}
        loading={loading}
      />
      <DonutCard
        title="Proporsi Badan Usaha"
        subtitle="Distribusi bentuk badan hukum perusahaan anggota"
        slices={badanSlices}
        total={total}
        loading={loading}
      />
    </div>
  )
}
