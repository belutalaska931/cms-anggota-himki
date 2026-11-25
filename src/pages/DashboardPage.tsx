import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import KpiCards from '../components/dashboard/KpiCards'
import DpdBarChart from '../components/dashboard/DpdBarChart'
import type { DpdStatItem } from '../components/dashboard/DpdBarChart'
import CompositionDonuts from '../components/dashboard/CompositionDonuts'
import type { DonutSlice } from '../components/dashboard/CompositionDonuts'
import RecentActivityWidget from '../components/dashboard/RecentActivityWidget'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { useToast } from '../context/ToastContext'
import { SKALA_USAHA } from '../types/anggota'
import type { Anggota, BadanUsaha, SkalaUsaha, StatusKeanggotaan } from '../types/anggota'
import type { Dpd } from '../types'

interface SummaryRow {
  id: string
  dpd_id: string
  badan_usaha: BadanUsaha
  skala_usaha: SkalaUsaha
  status_keanggotaan: StatusKeanggotaan
}

const SKALA_COLORS: Record<SkalaUsaha, string> = {
  UMKM: '#0ea5e9',
  UKM: '#14b8a6',
  Menengah: '#C59B27',
  'PT Besar': '#4A74BE',
}

const BADAN_COLORS: Record<BadanUsaha, string> = {
  PT: '#0F2C59',
  CV: '#C59B27',
  UD: '#14b8a6',
  Koperasi: '#6366f1',
  Lainnya: '#94a3b8',
}

const BADAN_DARK_COLORS: Record<BadanUsaha, string> = {
  PT: '#4A74BE',
  CV: '#D1A93A',
  UD: '#2dd4bf',
  Koperasi: '#818cf8',
  Lainnya: '#94a3b8',
}

function shortenDpdName(name: string): string {
  const cleaned = name.replace(/^DPD\s+(HIMKI\s+)?/i, '').trim()
  return cleaned.length > 18 ? `${cleaned.slice(0, 17)}…` : cleaned || name
}

async function fetchAllSummaryRows(lockedDpd: string): Promise<SummaryRow[]> {
  const pageSize = 1000
  const all: SummaryRow[] = []
  let from = 0
  while (true) {
    let q = supabase
      .from('anggota')
      .select('id, dpd_id, badan_usaha, skala_usaha, status_keanggotaan')
      .range(from, from + pageSize - 1)
    if (lockedDpd) q = q.eq('dpd_id', lockedDpd)
    const { data, error } = await q
    if (error) throw error
    const batch = (data ?? []) as SummaryRow[]
    all.push(...batch)
    if (batch.length < pageSize) break
    from += pageSize
  }
  return all
}

async function fetchRecentMembers(lockedDpd: string): Promise<Anggota[]> {
  const buildBase = () => {
    let q = supabase.from('anggota').select('*')
    if (lockedDpd) q = q.eq('dpd_id', lockedDpd)
    return q
  }

  // Prioritaskan urutan updated_at, fallback otomatis ke created_at bila kolom updated_at belum ada di skema DB
  const primary = await buildBase().order('updated_at', { ascending: false, nullsFirst: false }).limit(5)
  if (!primary.error) return (primary.data ?? []) as Anggota[]

  const secondary = await buildBase().order('created_at', { ascending: false, nullsFirst: false }).limit(5)
  if (!secondary.error) return (secondary.data ?? []) as Anggota[]

  const fallback = await buildBase().limit(5)
  if (fallback.error) throw fallback.error
  return (fallback.data ?? []) as Anggota[]
}

export default function DashboardPage() {
  const { profile } = useAuth()
  const { dark } = useUI()
  const toast = useToast()

  const isAdminDpd = profile?.role === 'admin_dpd'
  const lockedDpd = isAdminDpd ? (profile?.dpd_id ?? '') : ''

  const [dpds, setDpds] = useState<Dpd[]>([])
  const [summaryRows, setSummaryRows] = useState<SummaryRow[]>([])
  const [recentMembers, setRecentMembers] = useState<Anggota[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadDashboard = useCallback(
    async (isManual = false) => {
      if (!profile) return
      if (isAdminDpd && !lockedDpd) {
        setSummaryRows([])
        setRecentMembers([])
        setLoading(false)
        return
      }
      if (isManual) setRefreshing(true)
      else setLoading(true)

      try {
        const [dpdRes, rows, recent] = await Promise.all([
          supabase.from('dpd').select('id, name').order('name'),
          fetchAllSummaryRows(lockedDpd),
          fetchRecentMembers(lockedDpd),
        ])
        if (dpdRes.error) throw dpdRes.error
        setDpds((dpdRes.data ?? []) as Dpd[])
        setSummaryRows(rows)
        setRecentMembers(recent)
      } catch (e) {
        toast.error(`Gagal memuat analitik dashboard: ${e instanceof Error ? e.message : 'Terjadi kesalahan'}`)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [profile, isAdminDpd, lockedDpd, toast],
  )

  useEffect(() => {
    void loadDashboard(false)
  }, [loadDashboard])

  const dpdMap = useMemo(() => new Map(dpds.map((d) => [d.id, d.name])), [dpds])
  const dpdName = useCallback((id: string) => dpdMap.get(id) ?? 'DPD Tidak Diketahui', [dpdMap])

  const stats = useMemo(() => {
    let active = 0
    let pending = 0
    let umkm = 0
    let ukm = 0

    const skalaCount: Record<SkalaUsaha, number> = {
      UMKM: 0,
      UKM: 0,
      Menengah: 0,
      'PT Besar': 0,
    }
    const badanCount: Record<BadanUsaha, number> = {
      PT: 0,
      CV: 0,
      UD: 0,
      Koperasi: 0,
      Lainnya: 0,
    }
    const perDpd = new Map<string, { total: number; aktif: number; pending: number; nonAktif: number }>()
    for (const d of dpds) {
      if (!lockedDpd || d.id === lockedDpd) {
        perDpd.set(d.id, { total: 0, aktif: 0, pending: 0, nonAktif: 0 })
      }
    }

    for (const r of summaryRows) {
      if (r.status_keanggotaan === 'Aktif') active++
      else if (r.status_keanggotaan === 'Pending Verifikasi') pending++

      if (r.skala_usaha === 'UMKM') umkm++
      else if (r.skala_usaha === 'UKM') ukm++

      if (r.skala_usaha in skalaCount) skalaCount[r.skala_usaha]++
      if (r.badan_usaha in badanCount) badanCount[r.badan_usaha]++

      const bucket = perDpd.get(r.dpd_id) ?? { total: 0, aktif: 0, pending: 0, nonAktif: 0 }
      bucket.total++
      if (r.status_keanggotaan === 'Aktif') bucket.aktif++
      else if (r.status_keanggotaan === 'Pending Verifikasi') bucket.pending++
      else bucket.nonAktif++
      perDpd.set(r.dpd_id, bucket)
    }

    const total = summaryRows.length

    const dpdChart: DpdStatItem[] = Array.from(perDpd.entries())
      .map(([id, c]) => {
        const fullName = dpdMap.get(id) ?? 'Wilayah Lainnya'
        return {
          id,
          name: fullName,
          shortName: shortenDpdName(fullName),
          total: c.total,
          aktif: c.aktif,
          pending: c.pending,
          nonAktif: c.nonAktif,
          sharePct: total > 0 ? (c.total / total) * 100 : 0,
          isUserDpd: Boolean(lockedDpd && id === lockedDpd),
        }
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))

    const skalaSlices: DonutSlice[] = SKALA_USAHA.map((k) => ({
      name: k,
      value: skalaCount[k],
      color: SKALA_COLORS[k],
    }))

    // Tampilkan PT, CV, UD, Koperasi secara eksplisit, serta Lainnya jika ada data
    const badanKeys: BadanUsaha[] =
      badanCount.Lainnya > 0 ? ['PT', 'CV', 'UD', 'Koperasi', 'Lainnya'] : ['PT', 'CV', 'UD', 'Koperasi']

    return {
      total,
      active,
      pending,
      umkm,
      ukm,
      dpdChart,
      skalaSlices,
      badanCount,
      badanKeys,
    }
  }, [summaryRows, dpds, dpdMap, lockedDpd])

  const badanSlices: DonutSlice[] = useMemo(
    () =>
      stats.badanKeys.map((k) => ({
        name: k,
        value: stats.badanCount[k],
        color: dark ? BADAN_DARK_COLORS[k] : BADAN_COLORS[k],
      })),
    [stats.badanKeys, stats.badanCount, dark],
  )

  const scopeLabel = isAdminDpd
    ? `Wilayah ${profile?.dpd?.name ?? (lockedDpd ? dpdName(lockedDpd) : 'DPD')}`
    : `Cakupan Nasional (${dpds.length || 18} DPD)`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Dashboard Eksekutif"
          subtitle={`Selamat datang, ${profile?.full_name ?? 'Pengurus'}. Pantau ringkasan keanggotaan HIMKI secara real-time.`}
        />
        <button
          type="button"
          onClick={() => void loadDashboard(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-gold' : ''}`} />
          Muat Ulang Data
        </button>
      </div>

      {isAdminDpd && !lockedDpd && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          Akun Admin DPD Anda belum terhubung ke wilayah DPD manapun. Hubungi Superadmin DPP untuk pengaturan akses wilayah.
        </div>
      )}

      {/* 1. Empat Kartu KPI Utama */}
      <KpiCards
        total={stats.total}
        active={stats.active}
        umkm={stats.umkm}
        ukm={stats.ukm}
        pending={stats.pending}
        scopeLabel={scopeLabel}
        loading={loading}
      />

      {/* 2. Grafik Distribusi 18 DPD & Grafik Donat Proporsi */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <DpdBarChart data={stats.dpdChart} loading={loading} isScopedDpd={isAdminDpd} />
        </div>
        <div className="xl:col-span-1">
          <CompositionDonuts
            skalaSlices={stats.skalaSlices}
            badanSlices={badanSlices}
            total={stats.total}
            loading={loading}
          />
        </div>
      </div>

      {/* 3. Widget 5 Aktivitas Anggota Terbaru */}
      <RecentActivityWidget items={recentMembers} dpdName={dpdName} loading={loading} />
    </div>
  )
}
