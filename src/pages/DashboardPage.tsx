import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import KpiCards from '../components/dashboard/KpiCards'
import CompletenessWidget from '../components/dashboard/CompletenessWidget'
import IndonesiaDpdMap from '../components/dashboard/IndonesiaDpdMap'
import DpdBarChart from '../components/dashboard/DpdBarChart'
import type { DpdStatItem } from '../components/dashboard/DpdBarChart'
import CompositionDonuts from '../components/dashboard/CompositionDonuts'
import type { DonutSlice } from '../components/dashboard/CompositionDonuts'
import ExportersTableWidget from '../components/dashboard/ExportersTableWidget'
import type { ExporterRow } from '../components/dashboard/ExportersTableWidget'
import RecentActivityWidget from '../components/dashboard/RecentActivityWidget'
import { calculateMemberCompleteness } from '../utils/completeness'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { useToast } from '../context/ToastContext'
import { SKALA_USAHA } from '../types/anggota'
import type { Anggota, BadanUsaha, SkalaUsaha, StatusKeanggotaan } from '../types/anggota'
import type { Dpd } from '../types'

interface SummaryRow {
  id: string
  nomor_anggota: string
  nama_perusahaan: string
  dpd_id: string
  badan_usaha: BadanUsaha
  skala_usaha: SkalaUsaha
  status_keanggotaan: StatusKeanggotaan
  kota_kabupaten: string
  alamat_lengkap: string
  nama_pic: string
  telepon_pic: string
  email_utama: string
  website_url: string | null
  katalog_url: string | null
  logo_url: string | null
  is_ekspor?: boolean | null
  negara_tujuan_ekspor?: string[] | null
  nilai_ekspor_usd?: number | null
  tahun_berdiri?: number | null
  nomor_npwp?: string | null
  nama_owner?: string | null
  kategori_produk?: string | null
  bidang_usaha?: Anggota['bidang_usaha']
  kapasitas_container_bulan?: number | null
  tenaga_kerja_tetap?: number | null
  sertifikat_dimiliki?: string[] | null
}

// Palet Grafik Resmi HIMKI: Deep Teal, Warm Teak Gold, Sage Green, & Terracotta Wood
const SKALA_COLORS_LIGHT: Record<SkalaUsaha, string> = {
  UMKM: '#0D6E62',
  UKM: '#4D8B7A',
  Menengah: '#D4A338',
  'PT Besar': '#B86B35',
}

const SKALA_COLORS_DARK: Record<SkalaUsaha, string> = {
  UMKM: '#2DD4BF',
  UKM: '#5CA692',
  Menengah: '#D4A338',
  'PT Besar': '#D4844A',
}

const BADAN_COLORS_LIGHT: Record<BadanUsaha, string> = {
  PT: '#0D6E62',
  CV: '#D4A338',
  UD: '#4D8B7A',
  FA: '#7C6A9A',
  Koperasi: '#B86B35',
  Lainnya: '#8FA39E',
}

const BADAN_COLORS_DARK: Record<BadanUsaha, string> = {
  PT: '#2DD4BF',
  CV: '#D4A338',
  UD: '#5CA692',
  FA: '#A78BFA',
  Koperasi: '#D4844A',
  Lainnya: '#8FA39E',
}

function shortenDpdName(name: string): string {
  const cleaned = name.replace(/^DPD\s+(HIMKI\s+)?/i, '').trim()
  return cleaned.length > 18 ? `${cleaned.slice(0, 17)}…` : cleaned || name
}

async function fetchAllSummaryRows(lockedDpd: string): Promise<SummaryRow[]> {
  const pageSize = 1000
  const all: SummaryRow[] = []
  let from = 0
  let colTier: 2 | 1 | 0 = 2
  const COL_SETS: Record<2 | 1 | 0, string> = {
    2: 'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, tahun_berdiri, nomor_npwp, nama_owner, kategori_produk, bidang_usaha, kapasitas_container_bulan, tenaga_kerja_tetap, sertifikat_dimiliki',
    1: 'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd',
    0: 'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url',
  }
  while (true) {
    let q = supabase.from('anggota').select(COL_SETS[colTier]).range(from, from + pageSize - 1)
    if (lockedDpd) q = q.eq('dpd_id', lockedDpd)
    const { data, error } = await q
    if (error) {
      if (from === 0 && colTier > 0) {
        colTier = (colTier - 1) as 1 | 0
        continue
      }
      throw error
    }
    const batch = (data ?? []) as unknown as SummaryRow[]
    all.push(...batch)
    if (batch.length < pageSize) break
    from += pageSize
  }
  return all
}

async function fetchRecentMembers(lockedDpd: string): Promise<Anggota[]> {
  const buildBase = (withUpdatedAt: boolean) => {
    const cols = withUpdatedAt
      ? 'id, nomor_anggota, nama_perusahaan, badan_usaha, dpd_id, status_keanggotaan, logo_url, created_at, updated_at'
      : 'id, nomor_anggota, nama_perusahaan, badan_usaha, dpd_id, status_keanggotaan, logo_url, created_at'
    let q = supabase.from('anggota').select(cols)
    if (lockedDpd) q = q.eq('dpd_id', lockedDpd)
    return q
  }

  // Prioritaskan urutan updated_at, fallback otomatis ke created_at bila kolom updated_at belum ada di skema DB
  const primary = await buildBase(true).order('updated_at', { ascending: false, nullsFirst: false }).limit(5)
  if (!primary.error) return (primary.data ?? []) as unknown as Anggota[]

  const secondary = await buildBase(false).order('created_at', { ascending: false, nullsFirst: false }).limit(5)
  if (!secondary.error) return (secondary.data ?? []) as unknown as Anggota[]

  const fallback = await buildBase(false).limit(5)
  if (fallback.error) throw fallback.error
  return (fallback.data ?? []) as unknown as Anggota[]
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
  const [selectedDpdId, setSelectedDpdId] = useState<string | null>(null)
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

    const emptySkala = (): Record<SkalaUsaha, number> => ({
      UMKM: 0,
      UKM: 0,
      Menengah: 0,
      'PT Besar': 0,
    })
    const emptyBadan = (): Record<BadanUsaha, number> => ({
      PT: 0,
      CV: 0,
      UD: 0,
      FA: 0,
      Koperasi: 0,
      Lainnya: 0,
    })

    const skalaCount = emptySkala()
    const badanCount = emptyBadan()
    const perDpd = new Map<
      string,
      {
        total: number
        aktif: number
        pending: number
        nonAktif: number
        skala: Record<SkalaUsaha, number>
        badan: Record<BadanUsaha, number>
      }
    >()
    for (const d of dpds) {
      if (!lockedDpd || d.id === lockedDpd) {
        perDpd.set(d.id, {
          total: 0,
          aktif: 0,
          pending: 0,
          nonAktif: 0,
          skala: emptySkala(),
          badan: emptyBadan(),
        })
      }
    }

    for (const r of summaryRows) {
      if (r.status_keanggotaan === 'Aktif') active++
      else if (r.status_keanggotaan === 'Pending Verifikasi') pending++

      if (r.skala_usaha === 'UMKM') umkm++
      else if (r.skala_usaha === 'UKM') ukm++

      if (r.skala_usaha in skalaCount) skalaCount[r.skala_usaha]++
      if (r.badan_usaha in badanCount) badanCount[r.badan_usaha]++

      const bucket = perDpd.get(r.dpd_id) ?? {
        total: 0,
        aktif: 0,
        pending: 0,
        nonAktif: 0,
        skala: emptySkala(),
        badan: emptyBadan(),
      }
      bucket.total++
      if (r.status_keanggotaan === 'Aktif') bucket.aktif++
      else if (r.status_keanggotaan === 'Pending Verifikasi') bucket.pending++
      else bucket.nonAktif++
      if (r.skala_usaha in bucket.skala) bucket.skala[r.skala_usaha]++
      if (r.badan_usaha in bucket.badan) bucket.badan[r.badan_usaha]++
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
          skala: c.skala,
          badan: c.badan,
          isUserDpd: Boolean(lockedDpd && id === lockedDpd),
        }
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))

    // Filter dinamis untuk grafik komposisi & tabel eksportir mengikuti pin peta (khusus superadmin/admin_pusat)
    const activeScopedRows =
      !isAdminDpd && selectedDpdId
        ? summaryRows.filter((r) => r.dpd_id === selectedDpdId)
        : summaryRows

    const scopedSkala = emptySkala()
    const scopedBadan = emptyBadan()
    let eksportirCount = 0
    let lokalCount = 0
    let totalEksporUsd = 0
    let completenessSum = 0
    let completeCount = 0
    let incompleteCount = 0
    const exporters: ExporterRow[] = []

    for (const r of activeScopedRows) {
      if (r.skala_usaha in scopedSkala) scopedSkala[r.skala_usaha]++
      if (r.badan_usaha in scopedBadan) scopedBadan[r.badan_usaha]++

      const comp = calculateMemberCompleteness(r)
      completenessSum += comp.score
      if (comp.score >= 80) completeCount++
      else incompleteCount++

      if (r.is_ekspor) {
        eksportirCount++
        const val = Number(r.nilai_ekspor_usd ?? 0) || 0
        totalEksporUsd += val
        exporters.push({
          id: r.id,
          nomor_anggota: r.nomor_anggota,
          nama_perusahaan: r.nama_perusahaan,
          badan_usaha: r.badan_usaha,
          dpd_id: r.dpd_id,
          logo_url: r.logo_url,
          negara_tujuan_ekspor: Array.isArray(r.negara_tujuan_ekspor) ? r.negara_tujuan_ekspor : [],
          nilai_ekspor_usd: val,
        })
      } else {
        lokalCount++
      }
    }

    exporters.sort((a, b) => b.nilai_ekspor_usd - a.nilai_ekspor_usd || a.nama_perusahaan.localeCompare(b.nama_perusahaan))

    const skalaSlices: DonutSlice[] = SKALA_USAHA.map((k) => ({
      name: k,
      value: scopedSkala[k],
      color: dark ? SKALA_COLORS_DARK[k] : SKALA_COLORS_LIGHT[k],
    }))

    const badanKeys: BadanUsaha[] = [
      'PT',
      'CV',
      'UD',
      ...(scopedBadan.FA > 0 ? (['FA'] as BadanUsaha[]) : []),
      'Koperasi',
      ...(scopedBadan.Lainnya > 0 ? (['Lainnya'] as BadanUsaha[]) : []),
    ]

    const eksporSlices: DonutSlice[] = [
      { name: 'Eksportir', value: eksportirCount, color: dark ? '#2DD4BF' : '#0D6E62' },
      { name: 'Pasar Lokal', value: lokalCount, color: dark ? '#D4A338' : '#D4A338' },
    ]

    const averageCompleteness =
      activeScopedRows.length > 0 ? Math.round(completenessSum / activeScopedRows.length) : 0

    return {
      total,
      scopedTotal: activeScopedRows.length,
      active,
      pending,
      umkm,
      ukm,
      dpdChart,
      skalaSlices,
      badanCount: scopedBadan,
      badanKeys,
      eksporSlices,
      totalEksporUsd,
      exporters,
      averageCompleteness,
      completeCount,
      incompleteCount,
    }
  }, [summaryRows, dpds, dpdMap, lockedDpd, isAdminDpd, selectedDpdId, dark])

  const badanSlices: DonutSlice[] = useMemo(
    () =>
      stats.badanKeys.map((k) => ({
        name: k,
        value: stats.badanCount[k],
        color: dark ? BADAN_COLORS_DARK[k] : BADAN_COLORS_LIGHT[k],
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
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200 dark:hover:bg-[#1F3834]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-gold' : ''}`} />
          Muat Ulang Data
        </button>
      </div>

      {isAdminDpd && !lockedDpd && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          Akun Admin DPD Anda belum terhubung ke wilayah DPD manapun. Hubungi DPP untuk pengaturan akses wilayah.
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

      {/* 1b. Widget Skor Kelengkapan Data Anggota */}
      <CompletenessWidget
        averageScore={stats.averageCompleteness}
        completeCount={stats.completeCount}
        incompleteCount={stats.incompleteCount}
        total={stats.scopedTotal}
        scopeLabel={!isAdminDpd && selectedDpdId ? dpdName(selectedDpdId) : scopeLabel}
        loading={loading}
      />

      {/* 2. Peta Sebaran 18 DPD + Diagram Batang Vertikal (Khusus Superadmin IT & Admin Sekretariat DPP) */}
      {(profile?.role === 'superadmin_dpp' || profile?.role === 'admin_pusat') && (
        <div className="space-y-6">
          <IndonesiaDpdMap
            data={stats.dpdChart}
            totalMembers={stats.total}
            totalActive={stats.active}
            totalPending={stats.pending}
            selectedDpdId={selectedDpdId}
            onSelectDpd={setSelectedDpdId}
            loading={loading}
          />
          <DpdBarChart
            data={stats.dpdChart}
            loading={loading}
            selectedDpdId={selectedDpdId}
            onSelectDpd={setSelectedDpdId}
          />
        </div>
      )}

      {/* 3. Grafik Donat Proporsi Skala Usaha, Badan Usaha, & Orientasi Pasar (Eksportir vs Lokal) */}
      <CompositionDonuts
        skalaSlices={stats.skalaSlices}
        badanSlices={badanSlices}
        eksporSlices={stats.eksporSlices}
        totalEksporUsd={stats.totalEksporUsd}
        scopeBadge={!isAdminDpd && selectedDpdId ? dpdName(selectedDpdId) : scopeLabel}
        total={stats.scopedTotal}
        loading={loading}
      />

      {/* 4. Widget Tabel Ringkasan Rincian Anggota Eksportir */}
      <ExportersTableWidget
        items={stats.exporters}
        dpdName={dpdName}
        scopeLabel={!isAdminDpd && selectedDpdId ? dpdName(selectedDpdId) : scopeLabel}
        totalUsd={stats.totalEksporUsd}
        loading={loading}
      />

      {/* 5. Widget 5 Aktivitas Anggota Terbaru */}
      <RecentActivityWidget items={recentMembers} dpdName={dpdName} loading={loading} />
    </div>
  )
}
