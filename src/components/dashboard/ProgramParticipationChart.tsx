import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Trophy } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { normalizeRiwayatPartisipasi } from '../members/MemberParts'
import { PROGRAM_PARTISIPASI_OPTIONS } from '../../types/anggota'
import type { Anggota } from '../../types/anggota'

interface Props {
  members: Anggota[]
  scopeLabel: string
  selectedDpdId?: string | null
  dark: boolean
  loading: boolean
}

interface BarDatum {
  kategori: string
  shortLabel: string
  companies: number
  entries: number
}

function shortenCategory(kat: string): string {
  if (kat === 'Trade Expo Indonesia (TEI)') return 'TEI'
  if (kat === 'Misi Dagang / Pameran Luar Negeri') return 'Misi Dagang / LN'
  if (kat === 'Kurasi / PKE LPEI') return 'Kurasi / LPEI'
  return kat
}

const BAR_COLORS_LIGHT = ['#0D6E62', '#D4A338', '#4D8B7A', '#B86B35', '#0B5E54', '#C4912A', '#64748B']
const BAR_COLORS_DARK = ['#2DD4BF', '#D4A338', '#5CA692', '#D4844A', '#14B8A6', '#E3BC5A', '#94A3B8']

export default function ProgramParticipationChart({
  members,
  scopeLabel,
  selectedDpdId,
  dark,
  loading,
}: Props) {
  const navigate = useNavigate()
  const currentYear = new Date().getFullYear()
  const [selectedYear, setSelectedYear] = useState<string>('all')

  const { availableYears, chartData, uniqueCompanies, totalEntries } = useMemo(() => {
    const yearSet = new Set<number>([currentYear])
    const allLogsPerMember = members.map((m) => {
      const raw = m.riwayat_partisipasi ?? (m as unknown as { log_partisipasi?: unknown }).log_partisipasi
      const logs = normalizeRiwayatPartisipasi(raw)
      for (const l of logs) {
        if (l.tahun >= 1990 && l.tahun <= 2100) yearSet.add(l.tahun)
      }
      return { memberId: m.id, logs }
    })

    const yearNum = selectedYear === 'all' ? null : Number(selectedYear)
    const companySetPerCat = new Map<string, Set<string>>()
    const entryCountPerCat = new Map<string, number>()
    const participatingCompanies = new Set<string>()
    let totalCount = 0

    for (const opt of PROGRAM_PARTISIPASI_OPTIONS) {
      companySetPerCat.set(opt, new Set())
      entryCountPerCat.set(opt, 0)
    }

    for (const { memberId, logs } of allLogsPerMember) {
      for (const item of logs) {
        if (yearNum !== null && item.tahun !== yearNum) continue
        totalCount++
        participatingCompanies.add(memberId)
        const cat = (PROGRAM_PARTISIPASI_OPTIONS as readonly string[]).includes(item.kategori)
          ? item.kategori
          : 'Lainnya'
        companySetPerCat.get(cat)?.add(memberId)
        entryCountPerCat.set(cat, (entryCountPerCat.get(cat) ?? 0) + 1)
      }
    }

    const data: BarDatum[] = PROGRAM_PARTISIPASI_OPTIONS.map((kat) => ({
      kategori: kat,
      shortLabel: shortenCategory(kat),
      companies: companySetPerCat.get(kat)?.size ?? 0,
      entries: entryCountPerCat.get(kat) ?? 0,
    }))

    return {
      availableYears: Array.from(yearSet).sort((a, b) => b - a),
      chartData: data,
      uniqueCompanies: participatingCompanies.size,
      totalEntries: totalCount,
    }
  }, [members, selectedYear, currentYear])

  const buildMembersLink = (programParam: string) => {
    const params = new URLSearchParams()
    params.set('program', programParam)
    if (selectedDpdId) params.set('dpd', selectedDpdId)
    return `/anggota?${params.toString()}`
  }

  const totalMembers = members.length
  const penetrationPct = totalMembers > 0 ? Math.round((uniqueCompanies / totalMembers) * 100) : 0
  const colors = dark ? BAR_COLORS_DARK : BAR_COLORS_LIGHT

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#D4A338]" />
            <h2 className="text-base font-bold text-[#08473F] dark:text-[#2DD4BF]">
              Partisipasi &amp; Pemanfaatan Program Nasional HIMKI
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Jumlah perusahaan anggota yang berpartisipasi pada tiap program nasional · <strong>{scopeLabel}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filter Tahun Partisipasi Program"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#0D6E62] dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200"
          >
            <option value="all">Semua Tahun</option>
            {availableYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                Tahun {yr}
                {yr === currentYear ? ' (Berjalan)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ringkasan Angka & Aksi Cepat Kurasi */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/80 bg-[#F7F8F6] p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Perusahaan Berpartisipasi
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#0D6E62] dark:text-[#2DD4BF]">
              {loading ? '—' : uniqueCompanies.toLocaleString('id-ID')}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              dari {totalMembers.toLocaleString('id-ID')} ({penetrationPct}%)
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-[#F7F8F6] p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total Keikutsertaan Program
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#A2741F] dark:text-[#EED48E]">
              {loading ? '—' : totalEntries.toLocaleString('id-ID')}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              catatan program {selectedYear === 'all' ? '(akumulasi)' : `(${selectedYear})`}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-[#F7F8F6] p-3.5 text-xs dark:border-[#1F3834] dark:bg-[#0D1917]">
          <Link
            to={buildMembersLink('pernah')}
            className="inline-flex items-center justify-between font-semibold text-[#0D6E62] hover:underline dark:text-[#2DD4BF]"
          >
            <span>Lihat Anggota Peserta Program</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to={buildMembersLink('belum')}
            className="inline-flex items-center justify-between font-semibold text-amber-700 hover:underline dark:text-[#EED48E]"
          >
            <span>Kurasi Anggota Belum Pernah Ikut</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Grafik Batang Horizontal Responsif */}
      {loading ? (
        <div className="mt-5 h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-[#0D1917]" />
      ) : (
        <div className="mt-5 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke={dark ? '#1F3834' : '#E2E8F0'}
              />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fill: dark ? '#94A3B8' : '#64748B', fontSize: 11 }}
                axisLine={{ stroke: dark ? '#1F3834' : '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="shortLabel"
                width={132}
                tick={{ fill: dark ? '#E2E8F0' : '#334155', fontSize: 11, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: dark ? 'rgba(45, 212, 191, 0.08)' : 'rgba(13, 110, 98, 0.06)' }}
                contentStyle={{
                  backgroundColor: dark ? '#132421' : '#FFFFFF',
                  borderColor: dark ? '#1F3834' : '#E2E8F0',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: dark ? '#F1F5F9' : '#0F172A',
                }}
                formatter={(value, _name, item) => {
                  const payload = item?.payload as BarDatum | undefined
                  const companies = Number(value ?? 0)
                  const entries = payload?.entries ?? companies
                  return [
                    `${companies.toLocaleString('id-ID')} perusahaan (${entries.toLocaleString('id-ID')} keikutsertaan)`,
                    payload?.kategori ?? 'Program',
                  ]
                }}
              />
              <Bar
                dataKey="companies"
                radius={[0, 6, 6, 0]}
                barSize={22}
                className="cursor-pointer"
                onClick={(barData) => {
                  const kat = (barData as unknown as { kategori?: string })?.kategori
                  if (kat) navigate(buildMembersLink(kat))
                }}
              >
                {chartData.map((entry, idx) => (
                  <Cell key={entry.kategori} fill={colors[idx % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
        Klik batang program pada grafik di atas untuk langsung menyaring daftar perusahaan peserta program tersebut di halaman Data Anggota.
      </p>
    </div>
  )
}
