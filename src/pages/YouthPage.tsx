import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BarChart3,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FilterX,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  UsersRound,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import ConfirmModal from '../components/members/ConfirmModal'
import { YouthAvatar, YouthContactLinks, YouthKategoriBadge } from '../components/youth/YouthBadges'
import YouthDpdChart from '../components/youth/YouthDpdChart'
import type { YouthDpdDatum } from '../components/youth/YouthDpdChart'
import YouthFormModal from '../components/youth/YouthFormModal'
import { supabase } from '../lib/supabase'
import { exportYouthToCsv } from '../lib/youthCsv'
import { exportYouthToPdf } from '../lib/exportYouthPdf'
import type { YouthPdfExportMode } from '../lib/exportYouthPdf'
import { logAuditActivity } from '../utils/auditLogger'
import { sanitizeUserError, verifyActiveSessionRole } from '../utils/security'
import { STAFF_ROLES } from '../types'
import { useAuth } from '../context/AuthContext'
import { useDataCache } from '../context/DataCacheContext'
import { useUI } from '../context/UIContext'
import { useToast } from '../context/ToastContext'
import {
  buildInstagramUrl,
  buildWhatsappUrl,
  normalizeYouthKategori,
  YOUTH_KATEGORI_PERAN,
} from '../types/youth'
import type { YouthMember } from '../types/youth'

const YouthImportCsvModal = lazy(() => import('../components/youth/YouthImportCsvModal'))

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

function shortenDpdName(name: string): string {
  return name.replace(/^DPD\s+(HIMKI\s+)?/i, '').trim() || name
}

function buildPageNumbers(current: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i)
  const pages: (number | 'ellipsis')[] = [0]
  const start = Math.max(1, current - 1)
  const end = Math.min(totalPages - 2, current + 1)
  if (start > 1) pages.push('ellipsis')
  for (let i = start; i <= end; i++) pages.push(i)
  if (end < totalPages - 2) pages.push('ellipsis')
  pages.push(totalPages - 1)
  return pages
}

function SkeletonKpiValue() {
  return <div className="mt-2 h-8 w-20 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
}

export default function YouthPage() {
  const { profile } = useAuth()
  const {
    dpdList,
    youthList,
    youthSchemaPending,
    youthLoading,
    youthHasData,
    ensureFresh,
    ensureYouthFresh,
    invalidateYouth,
    upsertCachedYouth,
    removeCachedYouth,
  } = useDataCache()
  const { privacy } = useUI()
  const toast = useToast()

  const isAdminDpd = profile?.role === 'admin_dpd'
  const lockedDpd = isAdminDpd ? (profile?.dpd_id ?? '') : ''

  const [search, setSearch] = useState('')
  const [dpdFilter, setDpdFilter] = useState('')
  const [kategoriFilter, setKategoriFilter] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState<number>(25)

  const [formFor, setFormFor] = useState<YouthMember | 'new' | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [toDelete, setToDelete] = useState<YouthMember | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false)
  const pdfMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pdfMenuOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(e.target as Node)) {
        setPdfMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPdfMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [pdfMenuOpen])

  useEffect(() => {
    ensureFresh()
    ensureYouthFresh()
  }, [ensureFresh, ensureYouthFresh])

  const showInitialLoading = youthLoading && !youthHasData

  const dpdMap = useMemo(() => new Map(dpdList.map((d) => [d.id, d.name])), [dpdList])
  const dpdName = useCallback(
    (id: string | null) => (id ? (dpdMap.get(id) ?? 'Wilayah DPD') : '-'),
    [dpdMap],
  )

  const ownDpdName = useMemo(() => {
    if (!isAdminDpd) return ''
    return profile?.dpd?.name ?? (lockedDpd ? dpdName(lockedDpd) : 'DPD Wilayah Anda')
  }, [isAdminDpd, profile?.dpd?.name, lockedDpd, dpdName])

  // Data dasar sesuai cakupan RBAC (Pusat = semua, Admin DPD = wilayah sendiri)
  const scopedYouth = useMemo(() => {
    if (isAdminDpd) {
      if (!lockedDpd) return []
      return youthList.filter((y) => y.dpd_id === lockedDpd)
    }
    return youthList
  }, [youthList, isAdminDpd, lockedDpd])

  // Statistik 4 Kartu KPI
  const kpi = useMemo(() => {
    const total = scopedYouth.length
    const activeDpdIds = new Set<string>()
    let ownerPure = 0
    let studio = 0
    let penerus = 0
    let perintis = 0
    let akademisi = 0
    let umum = 0
    let withWa = 0
    let withIg = 0

    for (const y of scopedYouth) {
      if (y.dpd_id) activeDpdIds.add(y.dpd_id)
      const cat = normalizeYouthKategori(y.kategori_peran)
      if (cat === 'Pengusaha / Owner') ownerPure++
      else if (cat === 'Pengusaha / Studio') studio++
      else if (cat === 'Generasi Penerus / Afiliasi') penerus++
      else if (cat === 'Calon Wirausaha / Perintis') perintis++
      else if (cat === 'Akademisi / Profesional') akademisi++
      else umum++

      if (buildWhatsappUrl(y.no_whatsapp)) withWa++
      if (buildInstagramUrl(y.instagram)) withIg++
    }

    const ownerTotal = ownerPure + studio
    const penerusPerintisTotal = penerus + perintis

    return {
      total,
      activeDpdCount: activeDpdIds.size,
      ownerPure,
      studio,
      ownerTotal,
      penerus,
      perintis,
      penerusPerintisTotal,
      akademisi,
      umum,
      withWa,
      withIg,
    }
  }, [scopedYouth])

  // Data Grafik Batang Horizontal per DPD (khusus Pusat)
  const dpdChartData = useMemo<YouthDpdDatum[]>(() => {
    if (isAdminDpd) return []
    const total = scopedYouth.length
    const counts = new Map<string, { count: number; ownerCount: number; penerusCount: number }>()

    for (const y of scopedYouth) {
      if (!y.dpd_id) continue
      const cur = counts.get(y.dpd_id) ?? { count: 0, ownerCount: 0, penerusCount: 0 }
      cur.count++
      const cat = normalizeYouthKategori(y.kategori_peran)
      if (cat === 'Pengusaha / Owner' || cat === 'Pengusaha / Studio') cur.ownerCount++
      if (cat === 'Generasi Penerus / Afiliasi' || cat === 'Calon Wirausaha / Perintis') cur.penerusCount++
      counts.set(y.dpd_id, cur)
    }

    const result: YouthDpdDatum[] = []
    for (const [id, stat] of counts.entries()) {
      const fullName = dpdName(id)
      result.push({
        id,
        name: fullName,
        shortName: shortenDpdName(fullName),
        count: stat.count,
        ownerCount: stat.ownerCount,
        penerusCount: stat.penerusCount,
        sharePct: total > 0 ? (stat.count / total) * 100 : 0,
      })
    }

    return result.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'id'))
  }, [isAdminDpd, scopedYouth, dpdName])

  // Filter & Pencarian instan 0ms dari cache
  const filteredYouth = useMemo(() => {
    const q = search.trim().toLowerCase()
    return scopedYouth.filter((y) => {
      if (!isAdminDpd && dpdFilter && y.dpd_id !== dpdFilter) return false
      if (kategoriFilter) {
        const cat = normalizeYouthKategori(y.kategori_peran)
        if (cat !== kategoriFilter) return false
      }
      if (q) {
        const hay = `${y.nama_lengkap} ${y.nama_usaha ?? ''} ${y.keterangan ?? ''} ${dpdName(y.dpd_id)}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [scopedYouth, isAdminDpd, dpdFilter, kategoriFilter, search, dpdName])

  const total = filteredYouth.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(page, totalPages - 1)
  const rows = useMemo(
    () => filteredYouth.slice(safePage * pageSize, safePage * pageSize + pageSize),
    [filteredYouth, safePage, pageSize],
  )
  const startItem = total === 0 ? 0 : safePage * pageSize + 1
  const endItem = Math.min(total, (safePage + 1) * pageSize)
  const pageNumbers = useMemo(() => buildPageNumbers(safePage, totalPages), [safePage, totalPages])

  const hasActiveFilter = Boolean(search || kategoriFilter || (!isAdminDpd && dpdFilter))
  const resetFilters = () => {
    setSearch('')
    setDpdFilter('')
    setKategoriFilter('')
    setPage(0)
  }

  const handleExportCsv = () => {
    if (filteredYouth.length === 0) {
      toast.error('Tidak ada data Youth HIMKI untuk diekspor.')
      return
    }
    exportYouthToCsv(filteredYouth, dpdName)
    void logAuditActivity({
      module: 'Youth HIMKI',
      action: 'Export CSV Direktori Youth',
      targetLabel: `${filteredYouth.length} Anggota Youth`,
      details: {
        jumlah_baris: filteredYouth.length,
        cakupan_dpd: isAdminDpd ? ownDpdName : dpdFilter ? dpdName(dpdFilter) : 'Nasional',
      },
    })
    toast.success(`${filteredYouth.length.toLocaleString('id-ID')} data Youth HIMKI berhasil diekspor ke CSV.`)
  }

  const handleExportPdf = async (mode: YouthPdfExportMode) => {
    setPdfMenuOpen(false)
    if (filteredYouth.length === 0) {
      toast.error('Tidak ada data Youth HIMKI untuk diekspor ke PDF.')
      return
    }
    setExportingPdf(true)
    try {
      const scopeDpd = isAdminDpd
        ? ownDpdName
        : dpdFilter
          ? dpdName(dpdFilter)
          : null

      const filename = await exportYouthToPdf({
        rows: filteredYouth,
        dpdName,
        scopeDpdName: scopeDpd,
        activeKategori: kategoriFilter || null,
        activeSearch: search || null,
        mode,
      })
      const modeLabel =
        mode === 'grouped_per_dpd'
          ? 'Tabel Terpisah per DPD + Bagan Rekapitulasi'
          : 'Tabel Gabungan Nasional (1 Tabel Utuh)'
      void logAuditActivity({
        module: 'Youth HIMKI',
        action: 'Export PDF Direktori Youth',
        targetLabel: filename,
        details: {
          format_pdf: modeLabel,
          jumlah_baris: filteredYouth.length,
          cakupan: scopeDpd ?? 'Seluruh Wilayah Nasional',
          kategori_filter: kategoriFilter || 'Semua',
        },
      })
      toast.success(
        `${filteredYouth.length.toLocaleString('id-ID')} data Youth HIMKI berhasil diekspor ke ${filename}.`,
      )
    } catch (err) {
      toast.error(
        `Gagal membuat PDF Youth HIMKI: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`,
      )
    } finally {
      setExportingPdf(false)
    }
  }

  const handleDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      const authCheck = await verifyActiveSessionRole(STAFF_ROLES)
      if (!authCheck.ok) {
        toast.error(authCheck.message)
        return
      }
      let q = supabase.from('youth_members').delete().eq('id', toDelete.id)
      if (lockedDpd) q = q.eq('dpd_id', lockedDpd)
      const { error } = await q
      if (error) {
        toast.error(`Gagal menghapus: ${sanitizeUserError(error, 'Tidak dapat menghapus data Youth HIMKI.')}`)
      } else {
        toast.success(`"${toDelete.nama_lengkap}" berhasil dihapus dari direktori Youth HIMKI.`)
        void logAuditActivity({
          module: 'Youth HIMKI',
          action: 'Hapus Anggota Youth',
          targetId: toDelete.id,
          targetLabel: toDelete.nama_lengkap,
          details: {
            nama_usaha: toDelete.nama_usaha || '-',
            dpd: dpdName(toDelete.dpd_id),
            kategori_peran: toDelete.kategori_peran || 'Anggota Youth',
          },
        })
        removeCachedYouth(toDelete.id)
        if (rows.length === 1 && safePage > 0) setPage((p) => Math.max(0, p - 1))
        void invalidateYouth()
      }
    } finally {
      setDeleting(false)
      setToDelete(null)
    }
  }

  const fmt = (n: number) => n.toLocaleString('id-ID')
  const ownerPct = kpi.total > 0 ? ((kpi.ownerTotal / kpi.total) * 100).toFixed(1) : '0.0'
  const penerusPct = kpi.total > 0 ? ((kpi.penerusPerintisTotal / kpi.total) * 100).toFixed(1) : '0.0'
  const totalDpdReference = dpdList.length > 0 ? dpdList.length : 18

  return (
    <div className="space-y-6">
      {/* Header & Aksi Utama */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Youth HIMKI"
          subtitle={
            isAdminDpd
              ? `Direktori generasi muda, pengusaha muda, dan penerus industri mebel & kerajinan di ${ownDpdName}.`
              : 'Direktori nasional generasi muda, pengusaha muda, studio kreatif, dan generasi penerus HIMKI lintas DPD.'
          }
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            disabled={youthSchemaPending || (isAdminDpd && !lockedDpd)}
            className="inline-flex items-center gap-2 rounded-lg border border-navy/20 bg-navy-50/70 px-3.5 py-2.5 text-sm font-semibold text-navy shadow-sm transition hover:bg-navy-100/80 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gold/30 dark:bg-gold/10 dark:text-gold dark:hover:bg-gold/20"
          >
            <Upload className="h-4 w-4" />
            Import CSV Youth
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={total === 0 || (isAdminDpd && !lockedDpd)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200 dark:hover:bg-[#1F3834]"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Export CSV
          </button>
          <div ref={pdfMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setPdfMenuOpen((v) => !v)}
              disabled={exportingPdf || total === 0 || (isAdminDpd && !lockedDpd)}
              aria-expanded={pdfMenuOpen}
              aria-haspopup="menu"
              title="Pilih format ekspor dokumen PDF A4 resmi Youth HIMKI"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200 dark:hover:bg-[#1F3834]"
            >
              {exportingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin text-gold" />
              ) : (
                <FileText className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              )}
              {exportingPdf ? 'Menyiapkan PDF…' : 'Export PDF'}
              {!exportingPdf && (
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
                    pdfMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              )}
            </button>

            {pdfMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-2 w-80 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-[#1F3834] dark:bg-[#132421]"
              >
                <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Pilih Format Export PDF (A4)
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExportPdf('combined')}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  <div
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    <Table2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-800 dark:text-white">
                      Tabel Gabungan Nasional
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      1 tabel utuh urut DPD (A–Z) lalu Nama (A–Z), nomor berlanjut 1 s/d {fmt(total)}.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExportPdf('grouped_per_dpd')}
                  className="mt-1 flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-800 dark:text-white">
                      Terpisah per DPD + Bagan Rekap
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      Sub-tabel tiap DPD (nomor mulai dari 1) + bagan batang vektor &amp; tabel rekap nasional di halaman terakhir.
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFormFor('new')}
            disabled={youthSchemaPending || (isAdminDpd && !lockedDpd)}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Tambah Anggota Youth
          </button>
        </div>
      </div>

      {isAdminDpd && !lockedDpd && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          Akun Admin DPD Anda belum terhubung ke wilayah DPD. Hubungi Sekretariat DPP HIMKI.
        </div>
      )}

      {youthSchemaPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>Tabel <code>youth_members</code> belum dapat diakses di Supabase.</strong> Pastikan tabel{' '}
          <code>public.youth_members</code> dan kebijakan RLS untuk pengurus sudah aktif.
        </div>
      )}

      {/* 4 Kartu KPI Atas */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Total Anggota Youth Terdaftar */}
        <div className="card relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: 'var(--accent-primary)' }} />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Anggota Youth
              </p>
              {showInitialLoading ? (
                <SkeletonKpiValue />
              ) : (
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {fmt(kpi.total)}
                </p>
              )}
            </div>
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <UsersRound className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {isAdminDpd ? ownDpdName : 'Cakupan Nasional'}
            </span>
          </div>
        </div>

        {/* 2. Jumlah Wilayah DPD Aktif */}
        <div className="card relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Wilayah DPD Aktif
              </p>
              {showInitialLoading ? (
                <SkeletonKpiValue />
              ) : (
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {fmt(kpi.activeDpdCount)}
                  </p>
                  {!isAdminDpd && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                      / {totalDpdReference} DPD
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <MapPin className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {isAdminDpd ? (
              <span>
                WA Aktif: <strong className="text-slate-700 dark:text-slate-200">{fmt(kpi.withWa)}</strong> · IG:{' '}
                <strong className="text-slate-700 dark:text-slate-200">{fmt(kpi.withIg)}</strong>
              </span>
            ) : (
              <span>
                DPD yang telah memiliki anggota Youth HIMKI terdaftar
              </span>
            )}
          </div>
        </div>

        {/* 3. Pengusaha / Owner Muda */}
        <div className="card relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-gold" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Pengusaha / Owner Muda
              </p>
              {showInitialLoading ? (
                <SkeletonKpiValue />
              ) : (
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {fmt(kpi.ownerTotal)}
                  </p>
                  <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs font-semibold text-gold-700 dark:bg-gold/20 dark:text-gold-200">
                    {ownerPct}%
                  </span>
                </div>
              )}
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-600 dark:bg-gold/15 dark:text-gold-300">
              <Briefcase className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Owner: <strong className="text-slate-700 dark:text-slate-200">{fmt(kpi.ownerPure)}</strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span>
              Studio: <strong className="text-slate-700 dark:text-slate-200">{fmt(kpi.studio)}</strong>
            </span>
          </div>
        </div>

        {/* 4. Generasi Penerus & Perintis */}
        <div className="card relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-indigo-500" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Generasi Penerus &amp; Perintis
              </p>
              {showInitialLoading ? (
                <SkeletonKpiValue />
              ) : (
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {fmt(kpi.penerusPerintisTotal)}
                  </p>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    {penerusPct}%
                  </span>
                </div>
              )}
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
              <Rocket className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Penerus: <strong className="text-slate-700 dark:text-slate-200">{fmt(kpi.penerus)}</strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span>
              Perintis: <strong className="text-slate-700 dark:text-slate-200">{fmt(kpi.perintis)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Grafik Sebaran per DPD (Pusat) ATAU Banner Ringkasan Wilayah (Admin DPD) */}
      {isAdminDpd ? (
        <div
          className="card overflow-hidden p-5 text-white"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--accent-sidebar-from), var(--accent-sidebar-to))',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-[#F7E9C4]">
                <Sparkles className="h-3.5 w-3.5 text-[#D4A338]" />
                Ringkasan Youth Wilayah Anda
              </div>
              <h2 className="text-lg font-bold tracking-tight">
                {ownDpdName} — {fmt(kpi.total)} Anggota Youth Terdaftar
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-teal-50/85">
                Kelola direktori pengusaha muda, studio kreatif, dan generasi penerus anggota di wilayah{' '}
                <strong>{ownDpdName}</strong>. Anda dapat menambah anggota satu per satu maupun mengimpor daftar baru
                secara massal melalui file CSV.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                <div className="text-[10px] font-medium uppercase tracking-wider text-teal-100/80">
                  Owner &amp; Studio
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-white">{fmt(kpi.ownerTotal)}</div>
              </div>
              <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                <div className="text-[10px] font-medium uppercase tracking-wider text-teal-100/80">
                  Penerus &amp; Perintis
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-[#F7E9C4]">
                  {fmt(kpi.penerusPerintisTotal)}
                </div>
              </div>
              <div className="col-span-2 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm sm:col-span-1">
                <div className="text-[10px] font-medium uppercase tracking-wider text-teal-100/80">
                  Akademisi / Youth
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-white">
                  {fmt(kpi.akademisi + kpi.umum)}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <YouthDpdChart
          data={dpdChartData}
          loading={showInitialLoading}
          selectedDpdId={dpdFilter}
          onSelectDpd={(id) => {
            setDpdFilter(id)
            setPage(0)
          }}
        />
      )}

      {/* Filter & Pencarian */}
      <div className="card space-y-3 p-4">
        <div className={`grid gap-3 ${isAdminDpd ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
              placeholder="Cari nama anggota Youth, perusahaan/usaha, atau keterangan afiliasi…"
              className="input-base pl-10"
            />
          </div>

          {!isAdminDpd && (
            <select
              value={dpdFilter}
              onChange={(e) => {
                setDpdFilter(e.target.value)
                setPage(0)
              }}
              aria-label="Filter DPD Wilayah"
              className="input-base"
            >
              <option value="">Semua DPD Wilayah</option>
              {dpdList.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={kategoriFilter}
            onChange={(e) => {
              setKategoriFilter(e.target.value)
              setPage(0)
            }}
            aria-label="Filter Kategori Peran"
            className="input-base"
          >
            <option value="">Semua Kategori Peran</option>
            {YOUTH_KATEGORI_PERAN.map((kat) => (
              <option key={kat} value={kat}>
                {kat}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilter && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Menampilkan <strong>{fmt(total)}</strong> dari {fmt(scopedYouth.length)} anggota Youth
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
            >
              <FilterX className="h-3.5 w-3.5" /> Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* Tabel Direktori Youth (Desktop) & Kartu (Mobile) */}
      <div>
        {showInitialLoading ? (
          <div className="card space-y-3 p-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-[#0D1917]" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="card p-12 text-center">
            <UsersRound className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {scopedYouth.length === 0
                ? 'Belum ada data anggota Youth HIMKI'
                : 'Tidak ada anggota Youth yang cocok dengan pencarian/filter'}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {scopedYouth.length === 0
                ? 'Klik "+ Tambah Anggota Youth" atau "Import CSV Youth" untuk mulai menambahkan data.'
                : 'Coba ubah kata kunci pencarian atau reset filter di atas.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="card hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-[#1F3834] dark:bg-[#0D1917]/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Nama Lengkap</th>
                    <th className="px-4 py-3">Perusahaan / Usaha</th>
                    <th className="px-4 py-3">DPD Wilayah</th>
                    <th className="px-4 py-3">Kategori Peran</th>
                    <th className="px-4 py-3">Kontak</th>
                    <th className="px-4 py-3">Keterangan / Afiliasi</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1F3834]">
                  {rows.map((y) => (
                    <tr
                      key={y.id}
                      className="transition hover:bg-slate-50 dark:hover:bg-[#1F3834]/40"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <YouthAvatar name={y.nama_lengkap} />
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {y.nama_lengkap}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {y.nama_usaha && y.nama_usaha.trim() !== '-' ? (
                          <div className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{y.nama_usaha}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700 dark:text-slate-200">
                        {dpdName(y.dpd_id)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <YouthKategoriBadge value={y.kategori_peran} />
                      </td>
                      <td className="px-4 py-3.5">
                        <YouthContactLinks
                          whatsapp={y.no_whatsapp}
                          instagram={y.instagram}
                          privacy={privacy}
                        />
                      </td>
                      <td className="max-w-xs px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {y.keterangan?.trim() ? (
                          <p className="line-clamp-2" title={y.keterangan}>
                            {y.keterangan}
                          </p>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            title="Edit Anggota Youth"
                            aria-label={`Edit ${y.nama_lengkap}`}
                            onClick={() => setFormFor(y)}
                            className="rounded p-2 text-navy transition hover:bg-navy-50 dark:text-gold dark:hover:bg-[#1F3834]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Hapus Anggota Youth"
                            aria-label={`Hapus ${y.nama_lengkap}`}
                            onClick={() => setToDelete(y)}
                            className="rounded p-2 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {rows.map((y) => (
                <div key={y.id} className="card space-y-3 p-4">
                  <div className="flex items-start gap-3">
                    <YouthAvatar name={y.nama_lengkap} />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900 dark:text-white">{y.nama_lengkap}</div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {y.nama_usaha && y.nama_usaha.trim() !== '-' ? `${y.nama_usaha} · ` : ''}
                        {dpdName(y.dpd_id)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <YouthKategoriBadge value={y.kategori_peran} />
                  </div>

                  <YouthContactLinks
                    whatsapp={y.no_whatsapp}
                    instagram={y.instagram}
                    privacy={privacy}
                  />

                  {y.keterangan?.trim() && (
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {y.keterangan}
                    </p>
                  )}

                  <div className="flex justify-end gap-1 border-t border-slate-100 pt-2 dark:border-[#1F3834]">
                    <button
                      type="button"
                      onClick={() => setFormFor(y)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy-50 dark:text-gold dark:hover:bg-[#1F3834]"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(y)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Menampilkan{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {fmt(startItem)}–{fmt(endItem)}
            </strong>{' '}
            dari <strong className="text-slate-700 dark:text-slate-200">{fmt(total)}</strong> anggota Youth
          </span>
          <label className="inline-flex items-center gap-2 text-xs">
            <span>Baris:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(0)
              }}
              aria-label="Jumlah baris per halaman"
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-gold dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200"
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            aria-label="Halaman sebelumnya"
            className="rounded-lg border border-slate-300 p-2 transition hover:bg-slate-100 disabled:opacity-40 dark:border-[#1F3834] dark:hover:bg-[#1F3834]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers.map((item, idx) =>
              item === 'ellipsis' ? (
                <span key={`el-${idx}`} className="px-2 text-slate-400">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => setPage(item)}
                  className={`min-w-[34px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    item === safePage
                      ? 'tab-accent-active'
                      : 'border border-slate-200 hover:bg-slate-100 dark:border-[#1F3834] dark:hover:bg-[#1F3834]'
                  }`}
                >
                  {item + 1}
                </button>
              ),
            )}
          </div>

          <span className="px-2 text-xs sm:hidden">
            Hal. {safePage + 1} / {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Halaman berikutnya"
            className="rounded-lg border border-slate-300 p-2 transition hover:bg-slate-100 disabled:opacity-40 dark:border-[#1F3834] dark:hover:bg-[#1F3834]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Modal Tambah / Edit */}
      {formFor && (
        <YouthFormModal
          member={formFor === 'new' ? null : formFor}
          dpds={dpdList}
          onClose={() => setFormFor(null)}
          onSaved={(saved) => {
            if (saved) upsertCachedYouth(saved)
            setFormFor(null)
            void invalidateYouth()
          }}
        />
      )}

      {/* Modal Import CSV Youth */}
      {importOpen && (
        <Suspense fallback={null}>
          <YouthImportCsvModal
            dpds={dpdList}
            onClose={() => setImportOpen(false)}
            onImported={() => {
              setImportOpen(false)
              void invalidateYouth()
            }}
          />
        </Suspense>
      )}

      {/* Modal Konfirmasi Hapus */}
      {toDelete && (
        <ConfirmModal
          title="Hapus Anggota Youth HIMKI"
          message={`Yakin ingin menghapus "${toDelete.nama_lengkap}" dari direktori Youth HIMKI? Tindakan ini tidak dapat dibatalkan.`}
          confirmLabel="Hapus"
          busy={deleting}
          onConfirm={() => void handleDelete()}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  )
}
