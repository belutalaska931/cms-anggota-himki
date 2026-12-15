import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  Landmark,
  Loader2,
  Pencil,
  Search,
  Store,
  Users,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import DpdDetailModal from '../components/dpd/DpdDetailModal'
import OwnDpdCockpit from '../components/dpd/OwnDpdCockpit'
import { formatIdDate, parseDateOnly } from '../lib/kta'
import { calculateMemberCompleteness } from '../utils/completeness'
import {
  calculateDpdHealthScore,
  getMusdaStatus,
  normalizeAsetShowroom,
  normalizeProgramDaerah,
} from '../utils/dpdGovernance'
import type { DpdHealthBreakdown, MusdaLevel, MusdaStatusInfo } from '../utils/dpdGovernance'
import { useAuth } from '../context/AuthContext'
import { useDataCache } from '../context/DataCacheContext'
import { useToast } from '../context/ToastContext'
import { openAuthenticatedStoragePdf } from '../utils/securePdfManager'
import { logAuditActivity } from '../utils/auditLogger'
import type { DpdGovernance } from '../types'

interface EnrichedDpd {
  dpd: DpdGovernance
  totalMembers: number
  activeMembers: number
  avgMemberCompleteness: number
  asetCount: number
  programCount: number
  health: DpdHealthBreakdown
  musda: MusdaStatusInfo
  canEdit: boolean
  isOwnDpd: boolean
}

type SortKey = 'musda' | 'health_desc' | 'health_asc' | 'name' | 'members_desc'

function MusdaBadge({ info }: { info: MusdaStatusInfo }) {
  const styles: Record<MusdaLevel, string> = {
    red: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300',
    yellow:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300',
    green:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300',
    gray: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-400',
  }
  const dot: Record<MusdaLevel, string> = {
    red: 'bg-rose-500',
    yellow: 'bg-amber-500',
    green: 'bg-emerald-500',
    gray: 'bg-slate-400',
  }

  return (
    <span
      title={`${info.label} · ${info.countdownText}`}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${styles[info.level]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot[info.level]}`} />
      {info.shortLabel}
    </span>
  )
}

function HealthBar({ health }: { health: DpdHealthBreakdown }) {
  const barCls =
    health.score >= 80
      ? 'bg-[#0D6E62] dark:bg-[#2DD4BF]'
      : health.score >= 50
        ? 'bg-[#D4A338]'
        : 'bg-rose-500'
  const textCls =
    health.score >= 80
      ? 'text-[#0D6E62] dark:text-[#2DD4BF]'
      : health.score >= 50
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-rose-600 dark:text-rose-400'

  const tooltip = `Health Score ${health.score}% = Data Anggota (${health.memberScore}/40%) + Profil SK (${health.profileScore}/30%) + Keaktifan & Aset/Program (${health.activityScore}/30%)`

  return (
    <div title={tooltip} className="min-w-[116px]">
      <div className="flex items-center justify-between text-xs">
        <span className={`font-extrabold ${textCls}`}>{health.score}%</span>
        <span className="text-[10px] text-slate-400">
          {health.memberScore}+{health.profileScore}+{health.activityScore}
        </span>
      </div>
      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#0D1917]">
        <div className={`h-full rounded-full ${barCls}`} style={{ width: `${health.score}%` }} />
      </div>
    </div>
  )
}

export default function DpdGovernancePage() {
  const { profile } = useAuth()
  const toast = useToast()
  const [openingSkDpdId, setOpeningSkDpdId] = useState<string | null>(null)

  const handleOpenDpdSk = async (dpd: DpdGovernance) => {
    const skPath = dpd.file_sk_url ?? dpd.dokumen_sk_url
    if (!skPath) return
    setOpeningSkDpdId(dpd.id)
    try {
      await openAuthenticatedStoragePdf('sk-dpd', skPath)
      void logAuditActivity({
        module: 'Tata Kelola DPD',
        action: 'Akses / Lihat Dokumen SK DPP',
        targetId: dpd.id,
        targetLabel: dpd.name,
        details: {
          nomor_sk: dpd.nomor_sk || '-',
          storage_path: skPath,
        },
      })
    } catch (err) {
      toast.error(`Gagal membuka SK ${dpd.name}: ${err instanceof Error ? err.message : 'Akses ditolak'}`)
    } finally {
      setOpeningSkDpdId(null)
    }
  }
  const {
    anggotaList,
    dpdList,
    dpdSchemaPending,
    loading,
    hasData,
    ensureFresh,
    invalidateAndRefetch,
    updateCachedDpd,
  } = useDataCache()

  const isAdminDpd = profile?.role === 'admin_dpd'
  const isCentral = profile?.role === 'superadmin_dpp' || profile?.role === 'admin_pusat'
  const ownDpdId = isAdminDpd ? (profile?.dpd_id ?? null) : null

  const [search, setSearch] = useState('')
  const [musdaFilter, setMusdaFilter] = useState<'' | MusdaLevel | 'attention'>('')
  const [sortBy, setSortBy] = useState<SortKey>('musda')
  const [selected, setSelected] = useState<EnrichedDpd | null>(null)

  useEffect(() => {
    ensureFresh()
  }, [ensureFresh])

  const showSkeleton = loading && !hasData

  const enriched = useMemo<EnrichedDpd[]>(() => {
    const memberAgg = new Map<string, { total: number; active: number; compSum: number }>()
    for (const m of anggotaList) {
      const bucket = memberAgg.get(m.dpd_id) ?? { total: 0, active: 0, compSum: 0 }
      bucket.total++
      if (m.status_keanggotaan === 'Aktif') bucket.active++
      bucket.compSum += calculateMemberCompleteness(m).score
      memberAgg.set(m.dpd_id, bucket)
    }

    const now = new Date()
    return dpdList.map((dpd) => {
      const agg = memberAgg.get(dpd.id) ?? { total: 0, active: 0, compSum: 0 }
      const avgMemberCompleteness = agg.total > 0 ? Math.round(agg.compSum / agg.total) : 0
      const asetCount = normalizeAsetShowroom(dpd.aset_showroom).length
      const programCount = normalizeProgramDaerah(dpd.program_daerah).length
      const health = calculateDpdHealthScore(dpd, avgMemberCompleteness, agg.total, agg.active)
      const musda = getMusdaStatus(dpd.masa_bakti_selesai, now)
      const isOwnDpd = Boolean(ownDpdId && dpd.id === ownDpdId)
      const canEdit = isCentral || isOwnDpd

      return {
        dpd,
        totalMembers: agg.total,
        activeMembers: agg.active,
        avgMemberCompleteness,
        asetCount,
        programCount,
        health,
        musda,
        canEdit,
        isOwnDpd,
      }
    })
  }, [dpdList, anggotaList, isCentral, ownDpdId])

  const ownEnriched = useMemo(() => {
    if (!isAdminDpd) return null
    return enriched.find((e) => e.dpd.id === ownDpdId) ?? enriched[0] ?? null
  }, [enriched, isAdminDpd, ownDpdId])

  const kpi = useMemo(() => {
    const totalDpd = enriched.length
    const skAktif = enriched.filter((e) => e.musda.level === 'green').length
    const redMusda = enriched.filter((e) => e.musda.level === 'red').length
    const yellowMusda = enriched.filter((e) => e.musda.level === 'yellow').length
    const graySk = enriched.filter((e) => e.musda.level === 'gray').length
    const needsMusda = redMusda + yellowMusda
    const avgHealth =
      totalDpd > 0 ? Math.round(enriched.reduce((sum, e) => sum + e.health.score, 0) / totalDpd) : 0
    const totalAssets = enriched.reduce((sum, e) => sum + e.asetCount, 0)
    const dpdWithAssets = enriched.filter((e) => e.asetCount > 0).length
    const totalPrograms = enriched.reduce((sum, e) => sum + e.programCount, 0)
    const urgentList = enriched
      .filter((e) => e.musda.needsAttention)
      .sort((a, b) => (a.musda.daysRemaining ?? 9999) - (b.musda.daysRemaining ?? 9999))

    return {
      totalDpd,
      skAktif,
      redMusda,
      yellowMusda,
      graySk,
      needsMusda,
      avgHealth,
      totalAssets,
      dpdWithAssets,
      totalPrograms,
      urgentList,
    }
  }, [enriched])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = enriched.filter((item) => {
      if (musdaFilter === 'attention') {
        if (!item.musda.needsAttention) return false
      } else if (musdaFilter && item.musda.level !== musdaFilter) {
        return false
      }
      if (!q) return true
      const asetNames = normalizeAsetShowroom(item.dpd.aset_showroom)
        .map((a) => a.nama)
        .join(' ')
        .toLowerCase()
      return (
        item.dpd.name.toLowerCase().includes(q) ||
        (item.dpd.ketua_dpd ?? '').toLowerCase().includes(q) ||
        (item.dpd.nomor_sk ?? '').toLowerCase().includes(q) ||
        asetNames.includes(q)
      )
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'musda') {
        if (a.musda.sortRank !== b.musda.sortRank) return a.musda.sortRank - b.musda.sortRank
        if (a.musda.daysRemaining !== null && b.musda.daysRemaining !== null) {
          return a.musda.daysRemaining - b.musda.daysRemaining
        }
        return a.dpd.name.localeCompare(b.dpd.name)
      }
      if (sortBy === 'health_desc') return b.health.score - a.health.score || a.dpd.name.localeCompare(b.dpd.name)
      if (sortBy === 'health_asc') return a.health.score - b.health.score || a.dpd.name.localeCompare(b.dpd.name)
      if (sortBy === 'members_desc') return b.activeMembers - a.activeMembers || a.dpd.name.localeCompare(b.dpd.name)
      return a.dpd.name.localeCompare(b.dpd.name)
    })
  }, [enriched, search, musdaFilter, sortBy])

  const handleSavedDpd = (updated: DpdGovernance) => {
    updateCachedDpd(updated)
    setSelected(null)
    void invalidateAndRefetch()
  }

  // ==================== TAMPILAN TERISOLASI KHUSUS ADMIN DPD ====================
  if (isAdminDpd) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Tata Kelola DPD Saya"
          subtitle="Kokpit manajemen khusus wilayah DPD Anda — kelola profil SK, alarm Musda, aset showroom, dan program pembinaan daerah."
        />

        {dpdSchemaPending && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <strong>Kolom Tata Kelola DPD belum terpasang di Supabase.</strong> Jalankan migrasi{' '}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono dark:bg-black/30">
              supabase/migrations/2026_governance_phase1.sql
            </code>{' '}
            di Supabase SQL Editor.
          </div>
        )}

        {showSkeleton ? (
          <div className="card flex items-center justify-center p-12">
            <Loader2 className="h-6 w-6 animate-spin text-gold" />
          </div>
        ) : !ownDpdId || !ownEnriched ? (
          <div className="card p-8 text-center text-sm text-amber-800 dark:text-amber-200">
            Akun Admin DPD Anda belum terhubung ke wilayah DPD manapun. Hubungi DPP untuk penugasan wilayah.
          </div>
        ) : (
          <OwnDpdCockpit
            dpd={ownEnriched.dpd}
            totalMembers={ownEnriched.totalMembers}
            activeMembers={ownEnriched.activeMembers}
            avgMemberCompleteness={ownEnriched.avgMemberCompleteness}
            onOpenEditProfilSk={() => setSelected(ownEnriched)}
            onUpdated={(updated) => {
              updateCachedDpd(updated)
              void invalidateAndRefetch()
            }}
          />
        )}

        {selected && (
          <DpdDetailModal
            dpd={selected.dpd}
            canEdit={true}
            avgMemberCompleteness={selected.avgMemberCompleteness}
            totalMembers={selected.totalMembers}
            activeMembers={selected.activeMembers}
            onClose={() => setSelected(null)}
            onSaved={handleSavedDpd}
          />
        )}
      </div>
    )
  }

  // ==================== TAMPILAN NASIONAL 18 DPD (SUPERADMIN & ADMIN PUSAT) ====================
  return (
    <div className="space-y-6">
      <PageHeader
        title="Tata Kelola 18 DPD"
        subtitle="Scorecard kesehatan organisasi, tracker masa bakti SK & alert Musda, direktori aset showroom, dan program daerah 18 DPD HIMKI."
      />

      {dpdSchemaPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>Kolom Tata Kelola DPD belum terpasang di Supabase.</strong> Jalankan file migrasi{' '}
          <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono dark:bg-black/30">
            supabase/migrations/2026_governance_phase1.sql
          </code>{' '}
          di Supabase SQL Editor agar pengisian SK, Alert Musda, Aset Showroom, dan Program Daerah dapat disimpan.
        </div>
      )}

      {/* 4 Kartu KPI Utama Tata Kelola 18 DPD */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total DPD SK Aktif</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0D6E62] dark:bg-[#0D6E62]/20 dark:text-[#2DD4BF]">
              <Landmark className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {showSkeleton ? '—' : kpi.skAktif}
            </span>
            <span className="text-xs font-medium text-slate-500">/ {kpi.totalDpd || 18} DPD</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {kpi.graySk > 0 ? `${kpi.graySk} DPD belum menginput SK` : 'Seluruh SK DPD telah terdata'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMusdaFilter((prev) => (prev === 'attention' ? '' : 'attention'))}
          className={`card p-4 text-left transition hover:ring-2 hover:ring-amber-400/60 ${
            musdaFilter === 'attention' ? 'ring-2 ring-rose-500/70' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Perlu Perhatian Musda
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                kpi.redMusda > 0
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300'
                  : 'bg-amber-50 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300'
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span
              className={`text-2xl font-extrabold ${
                kpi.redMusda > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : kpi.yellowMusda > 0
                    ? 'text-amber-600 dark:text-amber-300'
                    : 'text-slate-900 dark:text-white'
              }`}
            >
              {showSkeleton ? '—' : kpi.needsMusda}
            </span>
            <span className="text-xs text-slate-500">DPD (&lt; 6 bln / habis)</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {kpi.redMusda} Wajib Musda · {kpi.yellowMusda} Persiapan Musda
          </div>
        </button>

        <div className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rata-rata Health Score
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-[#A2741F] dark:bg-[#D4A338]/20 dark:text-[#EED48E]">
              <Activity className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-[#08473F] dark:text-[#2DD4BF]">
              {showSkeleton ? '—' : `${kpi.avgHealth}%`}
            </span>
            <span className="text-xs text-slate-500">Nasional</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#0D1917]">
            <div
              className="h-full rounded-full bg-[#0D6E62] transition-all dark:bg-[#2DD4BF]"
              style={{ width: `${kpi.avgHealth}%` }}
            />
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Aset Showroom / Sentra
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
              <Store className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {showSkeleton ? '—' : kpi.totalAssets}
            </span>
            <span className="text-xs text-slate-500">aset di {kpi.dpdWithAssets} DPD</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {kpi.totalPrograms} agenda program pembinaan daerah tercatat
          </div>
        </div>
      </div>

      {/* Countdown Alert Banner bila ada DPD yang perlu Musda */}
      {!showSkeleton && kpi.urgentList.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-rose-800 dark:text-rose-200">
                Peringatan Masa Bakti SK &amp; Jadwal Musda ({kpi.urgentList.length} DPD)
              </div>
              <p className="mt-0.5 text-xs text-rose-700/90 dark:text-rose-300/90">
                Klik wilayah DPD di bawah ini untuk meninjau rincian SK atau memperbarui hasil Musda:
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {kpi.urgentList.map((item) => (
                  <button
                    key={item.dpd.id}
                    type="button"
                    onClick={() => setSelected(item)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition hover:opacity-90 ${
                      item.musda.level === 'red'
                        ? 'border-rose-300 bg-white text-rose-700 dark:border-rose-800 dark:bg-[#132421] dark:text-rose-300'
                        : 'border-amber-300 bg-white text-amber-800 dark:border-amber-800 dark:bg-[#132421] dark:text-amber-300'
                    }`}
                  >
                    <span>{item.dpd.name}</span>
                    <span className="opacity-75">· {item.musda.countdownText}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter, Pencarian & Sort */}
      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama DPD, ketua DPD, nomor SK, atau nama showroom…"
            className="input-base pl-10"
          />
        </div>
        <select
          value={musdaFilter}
          onChange={(e) => setMusdaFilter(e.target.value as '' | MusdaLevel | 'attention')}
          aria-label="Filter Status SK Musda"
          className="input-base"
        >
          <option value="">Semua Status SK ({enriched.length})</option>
          <option value="attention">Perlu Perhatian Musda (&lt; 6 Bln / Habis)</option>
          <option value="red">Merah · Wajib Musda / Masa Bakti Habis</option>
          <option value="yellow">Kuning · Persiapan Musda (90–180 hr)</option>
          <option value="green">Hijau · SK Aktif (&gt; 180 hr)</option>
          <option value="gray">Abu-abu · SK Belum Diinput</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          aria-label="Urutkan Scorecard DPD"
          className="input-base"
        >
          <option value="musda">Urutkan: Prioritas Musda</option>
          <option value="health_desc">Urutkan: Health Score Tertinggi</option>
          <option value="health_asc">Urutkan: Health Score Terendah</option>
          <option value="members_desc">Urutkan: Anggota Aktif Terbanyak</option>
          <option value="name">Urutkan: Nama DPD (A–Z)</option>
        </select>
      </div>

      {/* Scorecard 18 DPD */}
      {showSkeleton ? (
        <div className="card flex items-center justify-center p-12">
          <Loader2 className="h-6 w-6 animate-spin text-gold" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Tidak ada DPD yang sesuai dengan pencarian atau filter.
        </div>
      ) : (
        <>
          {/* Desktop Scorecard Table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-[#1F3834] dark:bg-[#0D1917]/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Wilayah DPD &amp; Pimpinan</th>
                  <th className="px-4 py-3">Anggota &amp; Data</th>
                  <th className="px-4 py-3">Health Score</th>
                  <th className="px-4 py-3">Masa Bakti SK &amp; Alert Musda</th>
                  <th className="px-4 py-3">Aset &amp; Program</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1F3834]">
                {filtered.map((item) => {
                  const endDate = parseDateOnly(item.dpd.masa_bakti_selesai)
                  return (
                    <tr
                      key={item.dpd.id}
                      onClick={() => setSelected(item)}
                      className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-[#1F3834]/40"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0D6E62]/10 text-[#0D6E62] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white">{item.dpd.name}</div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              Ketua: <strong className="font-medium text-slate-700 dark:text-slate-200">{item.dpd.ketua_dpd || 'Belum diisi'}</strong>
                            </div>
                            {item.dpd.nomor_sk && (
                              <div className="font-mono text-[11px] text-slate-400">SK: {item.dpd.nomor_sk}</div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {item.activeMembers.toLocaleString('id-ID')} aktif{' '}
                          <span className="font-normal text-slate-400">/ {item.totalMembers.toLocaleString('id-ID')} total</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Rata-rata data: <strong>{item.avgMemberCompleteness}%</strong>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <HealthBar health={item.health} />
                      </td>

                      <td className="px-4 py-3.5">
                        <MusdaBadge info={item.musda} />
                        <div className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                          {item.musda.countdownText}
                        </div>
                        {endDate && (
                          <div className="text-[11px] text-slate-400">s/d {formatIdDate(endDate)}</div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-1 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                            <Store className="h-3.5 w-3.5 text-[#0D6E62] dark:text-[#2DD4BF]" />
                            <strong>{item.asetCount}</strong> Showroom / Aset
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                            <ClipboardList className="h-3.5 w-3.5 text-[#D4A338]" />
                            <strong>{item.programCount}</strong> Program Daerah
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {(item.dpd.file_sk_url || item.dpd.dokumen_sk_url) && (
                            <button
                              type="button"
                              onClick={() => void handleOpenDpdSk(item.dpd)}
                              disabled={openingSkDpdId === item.dpd.id}
                              title="Buka Dokumen PDF SK Kepengurusan"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200 dark:hover:bg-[#1F3834]"
                            >
                              {openingSkDpdId === item.dpd.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FileText className="h-3.5 w-3.5 text-rose-500" />
                              )}
                              Lihat SK
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelected(item)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                              item.canEdit
                                ? 'tab-accent-active hover:opacity-90'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300 dark:hover:bg-[#1F3834]'
                            }`}
                          >
                            {item.canEdit ? (
                              <>
                                <Pencil className="h-3.5 w-3.5" /> Kelola
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" /> Lihat
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Scorecard Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((item) => {
              const endDate = parseDateOnly(item.dpd.masa_bakti_selesai)
              return (
                <div
                  key={item.dpd.id}
                  onClick={() => setSelected(item)}
                  className="card cursor-pointer space-y-3 p-4 transition active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{item.dpd.name}</div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Ketua: {item.dpd.ketua_dpd || 'Belum diisi'}
                      </div>
                    </div>
                    <MusdaBadge info={item.musda} />
                  </div>

                  <HealthBar health={item.health} />

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#F7F8F6] p-2.5 text-center text-xs dark:bg-[#0D1917]">
                    <div>
                      <div className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-white">
                        <Users className="h-3 w-3 text-[#0D6E62]" /> {item.activeMembers}
                      </div>
                      <div className="text-[10px] text-slate-500">Aktif ({item.avgMemberCompleteness}%)</div>
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-white">
                        <Store className="h-3 w-3 text-[#0D6E62]" /> {item.asetCount}
                      </div>
                      <div className="text-[10px] text-slate-500">Showroom</div>
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-white">
                        <ClipboardList className="h-3 w-3 text-[#D4A338]" /> {item.programCount}
                      </div>
                      <div className="text-[10px] text-slate-500">Program</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-[#1F3834]">
                    <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {item.musda.countdownText}
                        {endDate ? ` (${formatIdDate(endDate)})` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      {(item.dpd.file_sk_url || item.dpd.dokumen_sk_url) && (
                        <button
                          type="button"
                          onClick={() => void handleOpenDpdSk(item.dpd)}
                          disabled={openingSkDpdId === item.dpd.id}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200"
                        >
                          {openingSkDpdId === item.dpd.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <FileText className="h-3 w-3 text-rose-500" />
                          )}
                          Lihat SK
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="font-semibold text-[#0D6E62] dark:text-[#2DD4BF]"
                      >
                        Kelola →
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Legenda Bobot Health Score & Ambang Alert Musda */}
      <div className="card grid gap-4 p-4 text-xs text-slate-600 dark:text-slate-300 md:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[#08473F] dark:text-[#2DD4BF]">
            <CheckCircle2 className="h-4 w-4" /> Formula Health Score DPD (0–100%)
          </div>
          <ul className="list-disc space-y-1 pl-4">
            <li><strong>40%</strong> — Rata-rata skor kelengkapan data anggota di DPD tersebut.</li>
            <li><strong>30%</strong> — Kelengkapan profil SK (Ketua DPD, Nomor SK, Masa Bakti, Alamat Sekretariat).</li>
            <li><strong>30%</strong> — Keaktifan organisasi (15% anggota aktif &gt; 0 + 15% memiliki aset/program daerah).</li>
          </ul>
        </div>
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[#08473F] dark:text-[#2DD4BF]">
            <CalendarClock className="h-4 w-4" /> Indikator Countdown Alert Musda
          </div>
          <ul className="space-y-1">
            <li><span className="font-semibold text-rose-600 dark:text-rose-400">Merah (Wajib Musda):</span> Masa bakti habis atau sisa &lt; 90 hari (H-3 bulan).</li>
            <li><span className="font-semibold text-amber-700 dark:text-amber-300">Kuning (Persiapan Musda):</span> Sisa 90–180 hari (H-6 bulan).</li>
            <li><span className="font-semibold text-emerald-700 dark:text-emerald-400">Hijau (SK Aktif):</span> Sisa masa bakti &gt; 180 hari.</li>
            <li><span className="font-semibold text-slate-500">Abu-abu (SK Belum Diinput):</span> Tanggal berakhir masa bakti belum diisi.</li>
          </ul>
        </div>
      </div>

      {selected && (
        <DpdDetailModal
          dpd={selected.dpd}
          canEdit={selected.canEdit}
          avgMemberCompleteness={selected.avgMemberCompleteness}
          totalMembers={selected.totalMembers}
          activeMembers={selected.activeMembers}
          onClose={() => setSelected(null)}
          onSaved={handleSavedDpd}
        />
      )}
    </div>
  )
}
