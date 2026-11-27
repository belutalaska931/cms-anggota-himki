import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Indonesia from '@svg-maps/indonesia'
import { ArrowRight, Compass, Globe, MapPin, RotateCcw, ZoomIn } from 'lucide-react'
import { useUI } from '../../context/UIContext'
import type { DpdStatItem } from './DpdBarChart'
import type { SkalaUsaha } from '../../types/anggota'

interface DpdMapSpec {
  key: string
  shortLabel: string
  provinceId: string
  isJava: boolean
  // Koordinat titik pin di atas SVG @svg-maps/indonesia (viewBox asli 0 29 793 288)
  px: number
  py: number
  // Koordinat kotak callout pada Tampilan Klaster Nasional (viewBox -25 0 845 360)
  nx: number
  ny: number
  // Koordinat kotak callout pada Zoom Pulau Jawa (viewBox 156 190 226 122)
  jx?: number
  jy?: number
  keywords: string[]
}

const DPD_SPECS: DpdMapSpec[] = [
  // Sumatra
  { key: 'aceh', shortLabel: 'Aceh', provinceId: 'id-ac', isJava: false, px: 27, py: 56, nx: 92, ny: 24, keywords: ['aceh'] },
  { key: 'sumut', shortLabel: 'Sumut', provinceId: 'id-su', isJava: false, px: 64, py: 95, nx: 146, ny: 62, keywords: ['sumatra utara', 'sumatera utara', 'sumut', 'medan'] },
  { key: 'sumsel', shortLabel: 'Sumsel', provinceId: 'id-ss', isJava: false, px: 153, py: 184, nx: 52, ny: 186, keywords: ['sumatra selatan', 'sumatera selatan', 'sumsel', 'palembang'] },

  // Pulau Jawa (11 DPD)
  { key: 'banten', shortLabel: 'Banten', provinceId: 'id-bt', isJava: true, px: 186, py: 238, nx: 96, ny: 214, jx: 174, jy: 204, keywords: ['banten', 'tangerang', 'serang'] },
  { key: 'dki', shortLabel: 'DKI Jabodetabek', provinceId: 'id-jk', isJava: true, px: 199, py: 234, nx: 204, ny: 204, jx: 214, jy: 204, keywords: ['dki', 'jakarta', 'jabodetabek'] },
  { key: 'bandung', shortLabel: 'Bandung Raya', provinceId: 'id-jb', isJava: true, px: 209, py: 247, nx: 84, ny: 298, jx: 178, jy: 286, keywords: ['bandung'] },
  { key: 'cirebon', shortLabel: 'Cirebon Raya', provinceId: 'id-jb', isJava: true, px: 229, py: 240, nx: 132, ny: 326, jx: 254, jy: 204, keywords: ['cirebon'] },
  { key: 'priangan', shortLabel: 'Priangan', provinceId: 'id-jb', isJava: true, px: 224, py: 255, nx: 186, ny: 298, jx: 218, jy: 300, keywords: ['priangan', 'tasik', 'garut', 'ciamis'] },
  { key: 'semarang', shortLabel: 'Semarang', provinceId: 'id-jt', isJava: true, px: 258, py: 244, nx: 234, ny: 326, jx: 290, jy: 204, keywords: ['semarang'] },
  { key: 'jepara', shortLabel: 'Jepara Raya', provinceId: 'id-jt', isJava: true, px: 268, py: 238, nx: 308, ny: 204, jx: 326, jy: 204, keywords: ['jepara', 'kudus'] },
  { key: 'sleman', shortLabel: 'Sleman Raya', provinceId: 'id-yo', isJava: true, px: 262, py: 259, nx: 284, ny: 298, jx: 256, jy: 286, keywords: ['sleman'] },
  { key: 'diy', shortLabel: 'D.I. Yogyakarta', provinceId: 'id-yo', isJava: true, px: 263, py: 265, nx: 342, ny: 326, jx: 298, jy: 300, keywords: ['yogyakarta', 'jogja', 'diy'] },
  { key: 'solo', shortLabel: 'Solo Raya', provinceId: 'id-jt', isJava: true, px: 271, py: 256, nx: 386, ny: 298, jx: 336, jy: 286, keywords: ['solo', 'surakarta'] },
  { key: 'jatim', shortLabel: 'Jawa Timur', provinceId: 'id-ji', isJava: true, px: 305, py: 256, nx: 446, ny: 326, jx: 362, jy: 218, keywords: ['jawa timur', 'jatim', 'surabaya', 'pasuruan', 'malang'] },

  // Bali, NTB, Kalimantan, Sulawesi
  { key: 'bali', shortLabel: 'Bali', provinceId: 'id-ba', isJava: false, px: 344, py: 273, nx: 486, ny: 298, keywords: ['bali', 'denpasar'] },
  { key: 'ntb', shortLabel: 'NTB', provinceId: 'id-nb', isJava: false, px: 382, py: 275, nx: 538, ny: 326, keywords: ['nusa tenggara barat', 'ntb', 'lombok', 'mataram'] },
  { key: 'kalsel', shortLabel: 'Kalsel', provinceId: 'id-ks', isJava: false, px: 350, py: 178, nx: 406, ny: 212, keywords: ['kalimantan selatan', 'kalsel', 'banjarmasin'] },
  { key: 'sulteng', shortLabel: 'Sulteng', provinceId: 'id-st', isJava: false, px: 448, py: 155, nx: 544, ny: 112, keywords: ['sulawesi tengah', 'sulteng', 'palu'] },
]

function matchSpec(dpdName: string): DpdMapSpec | null {
  const norm = dpdName.toLowerCase().replace(/\./g, ' ').replace(/\s+/g, ' ').trim()
  for (const s of DPD_SPECS) {
    if (s.keywords.some((kw) => norm.includes(kw))) return s
  }
  return null
}

// Palet warna klaster provinsi sesuai gaya presentasi resmi HIMKI
function getProvinceFill(id: string, dark: boolean): string {
  switch (id) {
    // Sumatra: Hijau cerah
    case 'id-ac':
    case 'id-su':
    case 'id-ss':
      return '#22C55E'
    case 'id-sb':
    case 'id-ri':
    case 'id-kr':
    case 'id-ja':
    case 'id-be':
    case 'id-bb':
    case 'id-la':
      return '#4ADE80'
    // Banten: Biru keunguan
    case 'id-bt':
      return '#818CF8'
    // DKI Jakarta: Merah / Rose cerah
    case 'id-jk':
      return '#F43F5E'
    // Jawa Barat: Biru Royal
    case 'id-jb':
      return '#2563EB'
    // Jawa Tengah: Oranye hangat
    case 'id-jt':
      return '#FB923C'
    // D.I. Yogyakarta: Hijau Limau
    case 'id-yo':
      return '#A3E635'
    // Jawa Timur: Pink lembut
    case 'id-ji':
      return '#F472B6'
    // Bali: Merah Marun
    case 'id-ba':
      return '#E11D48'
    // NTB: Hijau Toska
    case 'id-nb':
      return '#2DD4BF'
    // Kalimantan, Sulawesi, Maluku, NTT, Papua: Hijau Tua HIMKI
    default:
      return dark ? '#1E3A34' : '#3B6E5C'
  }
}

const SKALA_DISPLAY: { key: SkalaUsaha; color: string }[] = [
  { key: 'PT Besar', color: '#B86B35' },
  { key: 'Menengah', color: '#D4A338' },
  { key: 'UKM', color: '#4D8B7A' },
  { key: 'UMKM', color: '#0D6E62' },
]

interface Props {
  data: DpdStatItem[]
  totalMembers: number
  totalActive: number
  totalPending: number
  selectedDpdId: string | null
  onSelectDpd: (id: string | null) => void
  loading: boolean
}

export default function IndonesiaDpdMap({
  data,
  totalMembers,
  totalActive,
  totalPending,
  selectedDpdId,
  onSelectDpd,
  loading,
}: Props) {
  const { dark } = useUI()
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [zoomJava, setZoomJava] = useState(false)

  const mappedPins = useMemo(() => {
    const used = new Set<string>()
    return data
      .map((item) => {
        const spec = matchSpec(item.name)
        if (!spec || used.has(spec.key)) return null
        used.add(spec.key)
        return { item, spec }
      })
      .filter((x): x is { item: DpdStatItem; spec: DpdMapSpec } => x !== null)
  }, [data])

  const visiblePins = useMemo(
    () => (zoomJava ? mappedPins.filter((p) => p.spec.isJava) : mappedPins),
    [mappedPins, zoomJava],
  )

  const selectedEntry = useMemo(
    () => (selectedDpdId ? mappedPins.find((p) => p.item.id === selectedDpdId) ?? null : null),
    [mappedPins, selectedDpdId],
  )
  const selectedItem = useMemo(
    () => (selectedDpdId ? data.find((d) => d.id === selectedDpdId) ?? null : null),
    [data, selectedDpdId],
  )
  const hoveredEntry = useMemo(
    () => (hoveredId ? mappedPins.find((p) => p.item.id === hoveredId) ?? null : null),
    [hoveredId, mappedPins],
  )

  const topDpd = data[0] ?? null
  const viewBox = zoomJava ? '156 190 226 122' : '-25 0 845 360'
  const seaBg = dark ? '#0D1917' : '#F3F7F6'

  // Ukuran callout dinamis per panjang label agar teks selalu utuh tanpa pemotongan (...)
  const boxH = zoomJava ? 10.5 : 19
  const badgeW = zoomJava ? 10.5 : 24
  const fontSize = zoomJava ? 3.3 : 7.5
  const pinR = zoomJava ? 2.4 : 4.2
  const getBoxWidth = (label: string) => {
    const charW = zoomJava ? 1.85 : 4.55
    const pad = zoomJava ? 5.5 : 12
    const minW = zoomJava ? 28 : 66
    return Math.max(minW, Math.round(label.length * charW + badgeW + pad))
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Peta Provinsi Indonesia Interaktif (2 Kolom Desktop) */}
      <div className="card flex flex-col p-5 lg:col-span-2">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#08473F] dark:text-[#2DD4BF]">
              Peta Klaster Sebaran 18 DPD HIMKI Indonesia
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Klik pin wilayah atau kotak label klaster untuk melihat rincian anggota dan menyorot grafik batang.
            </p>
          </div>

          {/* Toggle Mode Tampilan */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-[#1F3834] dark:bg-[#0D1917]">
            <button
              type="button"
              onClick={() => setZoomJava(false)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-semibold transition ${
                !zoomJava
                  ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Tampilan Klaster Nasional
            </button>
            <button
              type="button"
              onClick={() => setZoomJava(true)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-semibold transition ${
                zoomJava
                  ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <ZoomIn className="h-3.5 w-3.5" />
              Zoom Pulau Jawa (11 DPD)
            </button>
          </div>
        </div>

        {loading ? (
          <div className="h-[360px] w-full animate-pulse rounded-xl bg-slate-100 dark:bg-[#0D1917]" />
        ) : (
          <div
            className="relative w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-[#1F3834]"
            style={{ backgroundColor: seaBg }}
          >
            {/* Hover Floating Tooltip */}
            {hoveredEntry && (
              <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2 text-xs shadow-lg backdrop-blur dark:border-[#1F3834] dark:bg-[#132421]/95">
                <div className="font-bold text-[#0D6E62] dark:text-[#2DD4BF]">{hoveredEntry.item.name}</div>
                <div className="mt-0.5 text-slate-700 dark:text-slate-200">
                  <strong>{hoveredEntry.item.total.toLocaleString('id-ID')}</strong> anggota{' '}
                  <span className="text-slate-400">({hoveredEntry.item.sharePct.toFixed(1)}%)</span>
                </div>
              </div>
            )}

            <svg
              viewBox={viewBox}
              className="h-auto w-full select-none"
              role="img"
              aria-label="Peta sebaran 18 DPD HIMKI per provinsi di Indonesia"
            >
              {/* Layer 1: 34 Provinsi Indonesia Akurat dari @svg-maps/indonesia */}
              <g>
                {(Indonesia as { locations: { id: string; name: string; path: string }[] }).locations.map((loc) => {
                  const isSelectedProv = selectedEntry?.spec.provinceId === loc.id
                  return (
                    <path
                      key={loc.id}
                      d={loc.path}
                      fill={getProvinceFill(loc.id, dark)}
                      stroke={isSelectedProv ? '#D4A338' : dark ? '#0D1917' : '#ffffff'}
                      strokeWidth={isSelectedProv ? (zoomJava ? 0.9 : 1.6) : zoomJava ? 0.45 : 0.8}
                      strokeLinejoin="round"
                      opacity={selectedEntry && !isSelectedProv ? 0.82 : 1}
                    />
                  )
                })}
              </g>

              {/* Layer 2: Garis Penunjuk Siku (Callout Elbow Lines) */}
              <g pointerEvents="none">
                {visiblePins.map(({ item, spec }) => {
                  const bx = zoomJava && spec.jx !== undefined ? spec.jx : spec.nx
                  const by = zoomJava && spec.jy !== undefined ? spec.jy : spec.ny
                  const isSelected = selectedDpdId === item.id
                  const isHovered = hoveredId === item.id
                  const midY = by < spec.py ? by + boxH / 2 + (zoomJava ? 3 : 6) : by - boxH / 2 - (zoomJava ? 3 : 6)

                  return (
                    <polyline
                      key={`line-${item.id}`}
                      points={`${spec.px},${spec.py} ${spec.px},${midY} ${bx},${midY} ${bx},${by}`}
                      fill="none"
                      stroke={isSelected ? '#D4A338' : isHovered ? '#0D6E62' : dark ? '#94A3B8' : '#475569'}
                      strokeWidth={isSelected ? (zoomJava ? 0.75 : 1.4) : zoomJava ? 0.4 : 0.8}
                      strokeDasharray={isSelected ? undefined : zoomJava ? '1.2 1' : '2.5 2'}
                      opacity={isSelected || isHovered ? 1 : 0.72}
                    />
                  )
                })}
              </g>

              {/* Layer 3: Titik Pin Wilayah & Kotak Label Klaster Interaktif */}
              {visiblePins.map(({ item, spec }) => {
                const bx = zoomJava && spec.jx !== undefined ? spec.jx : spec.nx
                const by = zoomJava && spec.jy !== undefined ? spec.jy : spec.ny
                const isSelected = selectedDpdId === item.id
                const isHovered = hoveredId === item.id

                const pinColor = isSelected ? '#D4A338' : item.total > 0 ? '#E11D48' : '#94A3B8'
                const boxFill = isSelected
                  ? '#D4A338'
                  : dark
                    ? '#132421'
                    : '#FFFFFF'
                const boxStroke = isSelected
                  ? '#08473F'
                  : isHovered
                    ? '#0D6E62'
                    : dark
                      ? '#2E524B'
                      : '#CBD5E1'
                const labelColor = isSelected ? '#08473F' : dark ? '#F1F5F9' : '#0F172A'
                const badgeFill = isSelected
                  ? '#08473F'
                  : item.total > 0
                    ? '#0D6E62'
                    : dark
                      ? '#334155'
                      : '#94A3B8'
                const badgeText = isSelected ? '#F7E9C4' : '#FFFFFF'

                const boxW = getBoxWidth(spec.shortLabel)
                const handleSelect = () => onSelectDpd(isSelected ? null : item.id)

                return (
                  <g
                    key={item.id}
                    className="cursor-pointer"
                    onClick={handleSelect}
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId((curr) => (curr === item.id ? null : curr))}
                  >
                    {/* Efek Cincin Emas Berdenyut pada Pin saat Terpilih */}
                    {isSelected && (
                      <circle cx={spec.px} cy={spec.py} r={pinR * 2.4} fill="#D4A338" opacity="0.35">
                        <animate
                          attributeName="r"
                          values={`${pinR * 1.4};${pinR * 3.4};${pinR * 1.4}`}
                          dur="1.6s"
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="opacity"
                          values="0.55;0.05;0.55"
                          dur="1.6s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                    {/* Titik Pin Bulat di Lokasi Provinsi */}
                    <circle
                      cx={spec.px}
                      cy={spec.py}
                      r={isSelected ? pinR * 1.25 : pinR}
                      fill={pinColor}
                      stroke="#FFFFFF"
                      strokeWidth={zoomJava ? 0.6 : 1.2}
                    />

                    {/* Kotak Callout Klaster/DPD + Badge Jumlah Anggota */}
                    <g transform={`translate(${bx - boxW / 2}, ${by - boxH / 2})`}>
                      <rect
                        width={boxW}
                        height={boxH}
                        rx={zoomJava ? 2 : 4}
                        fill={boxFill}
                        stroke={boxStroke}
                        strokeWidth={isSelected ? (zoomJava ? 0.65 : 1.3) : zoomJava ? 0.4 : 0.85}
                      />
                      {/* Badge angka di sisi kanan kotak */}
                      <rect
                        x={boxW - badgeW - (zoomJava ? 1 : 2)}
                        y={zoomJava ? 1 : 2}
                        width={badgeW}
                        height={boxH - (zoomJava ? 2 : 4)}
                        rx={zoomJava ? 1.3 : 2.8}
                        fill={badgeFill}
                      />
                      <text
                        x={zoomJava ? 2.2 : 5}
                        y={boxH / 2}
                        dominantBaseline="central"
                        fill={labelColor}
                        fontSize={fontSize}
                        fontWeight={isSelected ? '700' : '600'}
                      >
                        {spec.shortLabel}
                      </text>
                      <text
                        x={boxW - badgeW / 2 - (zoomJava ? 1 : 2)}
                        y={boxH / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={badgeText}
                        fontSize={fontSize}
                        fontWeight="700"
                      >
                        {item.total}
                      </text>
                    </g>
                  </g>
                )
              })}
            </svg>
          </div>
        )}

        {/* Legenda Warna Klaster Provinsi */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#22C55E]" />Sumatra</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#818CF8]" />Banten</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#F43F5E]" />DKI</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />Jawa Barat</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#FB923C]" />Jawa Tengah</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#A3E635]" />DIY</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#F472B6]" />Jawa Timur</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#E11D48]" />Bali</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#2DD4BF]" />NTB</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#3B6E5C]" />Kalimantan, Sulawesi &amp; Lainnya</span>
        </div>
      </div>

      {/* Panel Ringkasan Interaktif (1 Kolom Desktop) */}
      <div className="card flex flex-col justify-between p-5 lg:col-span-1">
        {selectedItem ? (
          <div className="flex h-full flex-col justify-between space-y-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-0.5 text-[11px] font-semibold text-gold-700 dark:bg-[#D4A338]/20 dark:text-[#EED48E]">
                    <MapPin className="h-3 w-3" /> Wilayah Terpilih
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-[#08473F] dark:text-[#2DD4BF]">{selectedItem.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDpd(null)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-[#1F3834] dark:text-slate-300 dark:hover:bg-[#1F3834]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset ke Nasional
                </button>
              </div>

              {/* Total & Status Ringkas */}
              <div className="mt-4 rounded-xl bg-[#F7F8F6] p-3.5 dark:bg-[#0D1917]">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Anggota</span>
                  <span className="text-2xl font-extrabold text-[#0D6E62] dark:text-[#2DD4BF]">
                    {selectedItem.total.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Aktif: {selectedItem.aktif}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    Pending: {selectedItem.pending}
                  </span>
                  {selectedItem.nonAktif > 0 && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700 dark:bg-red-500/20 dark:text-red-300">
                      Non-Aktif: {selectedItem.nonAktif}
                    </span>
                  )}
                </div>
              </div>

              {/* Proporsi Skala Usaha */}
              <div className="mt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Proporsi Skala Usaha
                </h4>
                <div className="mt-2.5 space-y-2">
                  {SKALA_DISPLAY.map(({ key, color }) => {
                    const count = selectedItem.skala[key] ?? 0
                    const pct = selectedItem.total > 0 ? (count / selectedItem.total) * 100 : 0
                    return (
                      <div key={key}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-200">{key}</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {count}{' '}
                            <span className="font-normal text-slate-400">({pct.toFixed(0)}%)</span>
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0D1917]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: color }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Proporsi Badan Usaha */}
              <div className="mt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Proporsi Badan Usaha
                </h4>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-[#F7F8F6] px-2.5 py-1.5 dark:bg-[#0D1917]">
                    <span className="text-slate-600 dark:text-slate-300">PT</span>
                    <strong className="text-slate-900 dark:text-white">{selectedItem.badan.PT}</strong>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[#F7F8F6] px-2.5 py-1.5 dark:bg-[#0D1917]">
                    <span className="text-slate-600 dark:text-slate-300">CV</span>
                    <strong className="text-slate-900 dark:text-white">{selectedItem.badan.CV}</strong>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[#F7F8F6] px-2.5 py-1.5 dark:bg-[#0D1917]">
                    <span className="text-slate-600 dark:text-slate-300">UD</span>
                    <strong className="text-slate-900 dark:text-white">{selectedItem.badan.UD}</strong>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[#F7F8F6] px-2.5 py-1.5 dark:bg-[#0D1917]">
                    <span className="truncate text-slate-600 dark:text-slate-300">Koperasi/FA/Lain</span>
                    <strong className="text-slate-900 dark:text-white">
                      {selectedItem.badan.Koperasi + selectedItem.badan.FA + selectedItem.badan.Lainnya}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <Link
              to={`/anggota?dpd=${encodeURIComponent(selectedItem.id)}`}
              className="btn-primary w-full justify-center"
            >
              Lihat Daftar Anggota
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          /* Default: Ringkasan Nasional */
          <div className="flex h-full flex-col justify-between space-y-5">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-[#2DD4BF]">
                <Compass className="h-3 w-3" /> Ringkasan Nasional
              </span>
              <h3 className="mt-2 text-lg font-bold text-[#08473F] dark:text-[#2DD4BF]">
                Sebaran Keanggotaan 18 DPD
              </h3>

              <div className="mt-4 rounded-xl bg-[#F7F8F6] p-4 dark:bg-[#0D1917]">
                <div className="text-xs text-slate-500 dark:text-slate-400">Total Seluruh Anggota</div>
                <div className="mt-1 text-3xl font-extrabold text-[#0D6E62] dark:text-[#2DD4BF]">
                  {totalMembers.toLocaleString('id-ID')}
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Aktif: {totalActive.toLocaleString('id-ID')}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    Pending: {totalPending.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              {topDpd && topDpd.total > 0 && (
                <div className="mt-4 rounded-xl border border-[#D4A338]/40 bg-gold-50/70 p-3.5 dark:border-[#D4A338]/30 dark:bg-[#D4A338]/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-gold-700 dark:text-[#EED48E]">
                    DPD Terbanyak
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{topDpd.name}</span>
                    <span className="shrink-0 rounded-full bg-[#D4A338] px-2.5 py-0.5 text-xs font-bold text-[#08473F]">
                      {topDpd.total.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectDpd(topDpd.id)}
                    className="mt-2 text-xs font-semibold text-[#0D6E62] hover:underline dark:text-[#2DD4BF]"
                  >
                    Lihat detail {topDpd.shortName} →
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-[#1F3834] dark:bg-[#0D1917]/60 dark:text-slate-300">
              <strong>Tips Interaktif:</strong> Klik titik wilayah DPD atau kotak klaster pada peta untuk melihat detail komposisi, atau gunakan tombol <strong>Zoom Pulau Jawa (11 DPD)</strong> untuk tampilan lebih lega.
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
