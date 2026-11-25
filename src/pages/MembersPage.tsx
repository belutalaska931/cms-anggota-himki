import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Award,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileJson,
  FileSpreadsheet,
  FilterX,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { CompanyLogo, SkalaBadge, StatusBadge } from '../components/members/MemberParts'
import MemberFormModal from '../components/members/MemberFormModal'
import MemberDetailModal from '../components/members/MemberDetailModal'
import ConfirmModal from '../components/members/ConfirmModal'
import ImportCsvModal from '../components/members/ImportCsvModal'
import KtaModal from '../components/members/KtaModal'
import { supabase } from '../lib/supabase'
import { exportAnggotaToCsv, exportAnggotaToWixJson } from '../lib/exportAnggota'
import { formatCompanyName } from '../lib/formatCompany'
import { maskEmail, maskPhone } from '../lib/mask'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { useToast } from '../context/ToastContext'
import { BADAN_USAHA, SKALA_USAHA, STATUS_KEANGGOTAAN } from '../types/anggota'
import type { Anggota, StatusKeanggotaan } from '../types/anggota'
import type { Dpd } from '../types'

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

interface Filters {
  search: string
  dpd: string
  badan: string
  skala: string
  status: string
}
const EMPTY: Filters = { search: '', dpd: '', badan: '', skala: '', status: '' }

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

export default function MembersPage() {
  const { profile } = useAuth()
  const { privacy } = useUI()
  const toast = useToast()
  const isAdminDpd = profile?.role === 'admin_dpd'
  const lockedDpd = isAdminDpd ? (profile?.dpd_id ?? '') : ''

  const [searchParams, setSearchParams] = useSearchParams()
  const [dpds, setDpds] = useState<Dpd[]>([])
  const [filters, setFilters] = useState<Filters>(() => {
    const statusParam = searchParams.get('status') ?? ''
    const validStatus = (STATUS_KEANGGOTAAN as readonly string[]).includes(statusParam) ? statusParam : ''
    return { ...EMPTY, status: validStatus }
  })
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState<number>(25)
  const [rows, setRows] = useState<Anggota[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  const [formFor, setFormFor] = useState<Anggota | 'new' | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [detail, setDetail] = useState<Anggota | null>(null)
  const [ktaFor, setKtaFor] = useState<Anggota | null>(null)
  const [toDelete, setToDelete] = useState<Anggota | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState<'csv' | 'json' | null>(null)

  // Bulk selection & actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [bulkStatus, setBulkStatus] = useState<StatusKeanggotaan>('Aktif')
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false)

  const reqId = useRef(0)
  const selectAllRef = useRef<HTMLInputElement>(null)

  const effectiveDpd = lockedDpd || filters.dpd
  const dpdName = useMemo(() => {
    const m = new Map(dpds.map((d) => [d.id, d.name]))
    return (id: string) => m.get(id) ?? '-'
  }, [dpds])

  useEffect(() => {
    void supabase
      .from('dpd')
      .select('id, name')
      .order('name')
      .then(({ data, error }) => {
        if (error) toast.error(`Gagal memuat daftar DPD: ${error.message}`)
        else setDpds((data ?? []) as Dpd[])
      })
  }, [toast])

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(filters.search.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(t)
  }, [filters.search])

  useEffect(() => {
    if (!profile) return
    if (isAdminDpd && !lockedDpd) {
      setRows([])
      setTotal(0)
      setLoading(false)
      return
    }
    const id = ++reqId.current
    setLoading(true)
    setSelectedIds(new Set())
    let q = supabase.from('anggota').select('*', { count: 'exact' })
    if (effectiveDpd) q = q.eq('dpd_id', effectiveDpd)
    if (filters.badan) q = q.eq('badan_usaha', filters.badan)
    if (filters.skala) q = q.eq('skala_usaha', filters.skala)
    if (filters.status) q = q.eq('status_keanggotaan', filters.status)
    if (debouncedSearch) {
      const s = debouncedSearch.replace(/[,()%*\\]/g, ' ').trim()
      if (s) {
        q = q.or(
          `nama_perusahaan.ilike.%${s}%,nomor_anggota.ilike.%${s}%,kota_kabupaten.ilike.%${s}%,nama_pic.ilike.%${s}%`,
        )
      }
    }
    void q
      .order('nama_perusahaan')
      .range(page * pageSize, page * pageSize + pageSize - 1)
      .then(({ data, count, error }) => {
        if (id !== reqId.current) return
        if (error) toast.error(`Gagal memuat anggota: ${error.message}`)
        else {
          setRows((data ?? []) as Anggota[])
          setTotal(count ?? 0)
        }
        setLoading(false)
      })
  }, [
    profile,
    isAdminDpd,
    lockedDpd,
    effectiveDpd,
    filters.badan,
    filters.skala,
    filters.status,
    debouncedSearch,
    page,
    pageSize,
    reloadKey,
    toast,
  ])

  const allOnPageSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.id))
  const someOnPageSelected = rows.some((r) => selectedIds.has(r.id)) && !allOnPageSelected

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someOnPageSelected
    }
  }, [someOnPageSelected])

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(rows.map((r) => r.id)))
    }
  }

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const setFilter = (k: keyof Filters, v: string) => {
    setFilters((p) => ({ ...p, [k]: v }))
    if (k === 'status') {
      const next = new URLSearchParams(searchParams)
      if (v) next.set('status', v)
      else next.delete('status')
      setSearchParams(next, { replace: true })
    }
    if (k !== 'search') setPage(0)
  }
  const hasActive = Boolean(filters.search || filters.badan || filters.skala || filters.status || (!isAdminDpd && filters.dpd))
  const reset = () => {
    setFilters({ ...EMPTY })
    if (searchParams.size > 0) setSearchParams({}, { replace: true })
    setPage(0)
  }
  const reload = useCallback(() => setReloadKey((k) => k + 1), [])

  const fetchAllFilteredMembers = async (): Promise<Anggota[]> => {
    const batchSize = 1000
    const all: Anggota[] = []
    let from = 0
    while (true) {
      let q = supabase.from('anggota').select('*')
      if (effectiveDpd) q = q.eq('dpd_id', effectiveDpd)
      if (filters.badan) q = q.eq('badan_usaha', filters.badan)
      if (filters.skala) q = q.eq('skala_usaha', filters.skala)
      if (filters.status) q = q.eq('status_keanggotaan', filters.status)
      if (debouncedSearch) {
        const s = debouncedSearch.replace(/[,()%*\\]/g, ' ').trim()
        if (s) {
          q = q.or(
            `nama_perusahaan.ilike.%${s}%,nomor_anggota.ilike.%${s}%,kota_kabupaten.ilike.%${s}%,nama_pic.ilike.%${s}%`,
          )
        }
      }
      const { data, error } = await q.order('nama_perusahaan').range(from, from + batchSize - 1)
      if (error) throw error
      const batch = (data ?? []) as Anggota[]
      all.push(...batch)
      if (batch.length < batchSize) break
      from += batchSize
    }
    return all
  }

  const handleExport = async (format: 'csv' | 'json') => {
    if (isAdminDpd && !lockedDpd) return
    setExporting(format)
    try {
      const allRows = await fetchAllFilteredMembers()
      if (allRows.length === 0) {
        toast.error('Tidak ada data anggota untuk diekspor.')
        return
      }
      if (format === 'csv') {
        exportAnggotaToCsv(allRows, dpdName)
        toast.success(`${allRows.length.toLocaleString('id-ID')} data anggota berhasil diekspor ke CSV / Excel.`)
      } else {
        exportAnggotaToWixJson(allRows, dpdName)
        toast.success(`${allRows.length.toLocaleString('id-ID')} data anggota berhasil diekspor ke JSON Wix CMS.`)
      }
    } catch (e) {
      toast.error(`Gagal mengekspor data: ${e instanceof Error ? e.message : 'Terjadi kesalahan'}`)
    } finally {
      setExporting(null)
    }
  }

  const cleanupMemberFiles = async (targets: Anggota[]) => {
    const docPaths = targets
      .map((m) => m.dokumen_legalitas_url)
      .filter((p): p is string => Boolean(p))
    if (docPaths.length > 0) {
      await supabase.storage.from('himki-legalitas').remove(docPaths)
    }
    const marker = '/himki-logos/'
    const logoPaths = targets
      .map((m) => {
        const i = m.logo_url?.indexOf(marker) ?? -1
        return m.logo_url && i >= 0 ? m.logo_url.slice(i + marker.length) : null
      })
      .filter((p): p is string => Boolean(p))
    if (logoPaths.length > 0) {
      await supabase.storage.from('himki-logos').remove(logoPaths)
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    const { error } = await supabase.from('anggota').delete().eq('id', toDelete.id)
    if (error) {
      toast.error(`Gagal menghapus: ${error.message}`)
    } else {
      await cleanupMemberFiles([toDelete])
      toast.success(`${formatCompanyName(toDelete.nama_perusahaan, toDelete.badan_usaha)} berhasil dihapus.`)
      if (rows.length === 1 && page > 0) setPage((p) => p - 1)
      reload()
    }
    setDeleting(false)
    setToDelete(null)
  }

  const handleBulkStatusUpdate = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    setBulkBusy(true)
    const { error } = await supabase
      .from('anggota')
      .update({ status_keanggotaan: bulkStatus })
      .in('id', ids)
    setBulkBusy(false)
    if (error) {
      toast.error(`Gagal mengubah status massal: ${error.message}`)
      return
    }
    toast.success(`Status ${ids.length} anggota berhasil diubah menjadi "${bulkStatus}".`)
    setSelectedIds(new Set())
    reload()
  }

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    setBulkBusy(true)
    const targets = rows.filter((r) => selectedIds.has(r.id))
    const { error } = await supabase.from('anggota').delete().in('id', ids)
    if (error) {
      toast.error(`Gagal menghapus massal: ${error.message}`)
    } else {
      await cleanupMemberFiles(targets)
      toast.success(`${ids.length} anggota terpilih berhasil dihapus.`)
      if (ids.length >= rows.length && page > 0) setPage((p) => p - 1)
      setSelectedIds(new Set())
      reload()
    }
    setBulkBusy(false)
    setBulkDeleteConfirm(false)
  }

  const email = (m: Anggota) => (privacy ? maskEmail(m.email_utama) : m.email_utama)
  const phone = (m: Anggota) => (privacy ? maskPhone(m.telepon_pic) : m.telepon_pic)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const startItem = total === 0 ? 0 : page * pageSize + 1
  const endItem = Math.min(total, (page + 1) * pageSize)
  const pageNumbers = useMemo(() => buildPageNumbers(page, totalPages), [page, totalPages])

  const Actions = ({ m }: { m: Anggota }) => (
    <div className="flex items-center gap-1">
      <button title="Detail" aria-label="Detail" onClick={() => setDetail(m)} className="rounded p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"><Eye className="h-4 w-4" /></button>
      <button title="Lihat KTA" aria-label="Lihat KTA" onClick={() => setKtaFor(m)} className="rounded p-2 text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-slate-800"><Award className="h-4 w-4" /></button>
      <button title="Edit" aria-label="Edit" onClick={() => setFormFor(m)} className="rounded p-2 text-navy hover:bg-navy-50 dark:text-gold dark:hover:bg-slate-800"><Pencil className="h-4 w-4" /></button>
      <button title="Hapus" aria-label="Hapus" onClick={() => setToDelete(m)} className="rounded p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"><Trash2 className="h-4 w-4" /></button>
    </div>
  )

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title="Data Anggota" subtitle="Kelola database anggota HIMKI." />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            disabled={isAdminDpd && !lockedDpd}
            className="inline-flex items-center gap-2 rounded-lg border border-navy/20 bg-navy-50/70 px-3.5 py-2.5 text-sm font-semibold text-navy shadow-sm transition hover:bg-navy-100/80 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gold/30 dark:bg-gold/10 dark:text-gold dark:hover:bg-gold/20"
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => void handleExport('csv')}
            disabled={Boolean(exporting) || total === 0 || (isAdminDpd && !lockedDpd)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {exporting === 'csv' ? <Loader2 className="h-4 w-4 animate-spin text-gold" /> : <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
            Export CSV / Excel
          </button>
          <button
            type="button"
            onClick={() => void handleExport('json')}
            disabled={Boolean(exporting) || total === 0 || (isAdminDpd && !lockedDpd)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {exporting === 'json' ? <Loader2 className="h-4 w-4 animate-spin text-gold" /> : <FileJson className="h-4 w-4 text-gold-600 dark:text-gold" />}
            Export JSON Wix CMS
          </button>
          <button onClick={() => setFormFor('new')} className="btn-primary" disabled={isAdminDpd && !lockedDpd}>
            <Plus className="h-4 w-4" /> Tambah Anggota
          </button>
        </div>
      </div>

      {isAdminDpd && !lockedDpd && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          Akun Anda belum terhubung ke DPD. Hubungi Superadmin DPP.
        </div>
      )}

      <div className="card mb-4 space-y-3 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            placeholder="Cari nama perusahaan, nomor anggota, kota/kabupaten, atau nama PIC…"
            className="input-base pl-10"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <select
              value={lockedDpd || filters.dpd}
              onChange={(e) => setFilter('dpd', e.target.value)}
              disabled={isAdminDpd}
              aria-label="Filter DPD"
              className="input-base disabled:cursor-not-allowed disabled:opacity-70"
            >
              <option value="">Semua DPD</option>
              {dpds.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            {isAdminDpd && <Lock className="pointer-events-none absolute right-8 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />}
          </div>
          <select value={filters.badan} onChange={(e) => setFilter('badan', e.target.value)} aria-label="Filter Badan Usaha" className="input-base">
            <option value="">Semua Badan Usaha</option>
            {BADAN_USAHA.map((v) => <option key={v}>{v}</option>)}
          </select>
          <select value={filters.skala} onChange={(e) => setFilter('skala', e.target.value)} aria-label="Filter Skala Usaha" className="input-base">
            <option value="">Semua Skala Usaha</option>
            {SKALA_USAHA.map((v) => <option key={v}>{v}</option>)}
          </select>
          <select value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Filter Status" className="input-base">
            <option value="">Semua Status</option>
            {STATUS_KEANGGOTAAN.map((v) => <option key={v}>{v}</option>)}
          </select>
        </div>
        {hasActive && (
          <button onClick={reset} className="inline-flex items-center gap-2 text-sm font-medium text-red-600 hover:underline">
            <FilterX className="h-4 w-4" /> Reset Filter
          </button>
        )}
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/50 bg-gold-50/80 px-4 py-3 text-sm dark:border-gold/30 dark:bg-gold/10">
          <div className="flex items-center gap-2 font-semibold text-navy dark:text-gold-200">
            <CheckSquare className="h-4 w-4 text-gold-600 dark:text-gold" />
            <span>{selectedIds.size} anggota terpilih</span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="ml-2 text-xs font-medium text-slate-500 underline hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Batal pilih
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Pilih status massal"
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as StatusKeanggotaan)}
              disabled={bulkBusy}
              className="input-base w-auto py-1.5 text-xs"
            >
              {STATUS_KEANGGOTAAN.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkStatusUpdate()}
              className="btn-primary px-3 py-1.5 text-xs"
            >
              {bulkBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Terapkan Status
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setBulkDeleteConfirm(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Terpilih
            </button>
          </div>
        </div>
      )}

      <div className="relative">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-start justify-center rounded-xl bg-white/50 pt-12 dark:bg-slate-950/50">
            <Loader2 className="h-6 w-6 animate-spin text-gold" />
          </div>
        )}

        {!loading && rows.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Tidak ada anggota yang cocok dengan pencarian/filter.
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="card hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        checked={allOnPageSelected}
                        onChange={toggleSelectAll}
                        aria-label="Pilih semua di halaman ini"
                        className="h-4 w-4 rounded border-slate-300 accent-gold"
                      />
                    </th>
                    <th className="px-4 py-3">Perusahaan</th>
                    <th className="px-4 py-3">DPD / Kota</th>
                    <th className="px-4 py-3">PIC</th>
                    <th className="px-4 py-3">Skala</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((m) => {
                    const checked = selectedIds.has(m.id)
                    const displayName = formatCompanyName(m.nama_perusahaan, m.badan_usaha)
                    return (
                      <tr
                        key={m.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                          checked ? 'bg-gold-50/50 dark:bg-gold/10' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectOne(m.id)}
                            aria-label={`Pilih ${displayName}`}
                            className="h-4 w-4 rounded border-slate-300 accent-gold"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <CompanyLogo url={m.logo_url} name={displayName} />
                            <div>
                              <div className="font-semibold">{displayName}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">{m.nomor_anggota}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div>{dpdName(m.dpd_id)}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{m.kota_kabupaten}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div>{m.nama_pic}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{phone(m)}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{email(m)}</div>
                        </td>
                        <td className="px-4 py-3"><SkalaBadge value={m.skala_usaha} /></td>
                        <td className="px-4 py-3"><StatusBadge value={m.status_keanggotaan} /></td>
                        <td className="px-4 py-3"><div className="flex justify-end"><Actions m={m} /></div></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {rows.map((m) => {
                const checked = selectedIds.has(m.id)
                const displayName = formatCompanyName(m.nama_perusahaan, m.badan_usaha)
                return (
                  <div
                    key={m.id}
                    className={`card p-4 ${checked ? 'ring-2 ring-gold' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectOne(m.id)}
                        aria-label={`Pilih ${displayName}`}
                        className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-gold"
                      />
                      <CompanyLogo url={m.logo_url} name={displayName} size={48} />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">{displayName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{m.nomor_anggota} · {dpdName(m.dpd_id)} · {m.kota_kabupaten}</div>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <SkalaBadge value={m.skala_usaha} />
                      <StatusBadge value={m.status_keanggotaan} />
                    </div>
                    <div className="mt-3 text-sm">
                      <div>{m.nama_pic}</div>
                      <div className="text-slate-500 dark:text-slate-400">{phone(m)}</div>
                      <div className="break-all text-slate-500 dark:text-slate-400">{email(m)}</div>
                    </div>
                    <div className="mt-2 flex justify-end border-t border-slate-100 pt-2 dark:border-slate-800"><Actions m={m} /></div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>

      {/* Pagination Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Menampilkan <strong className="text-slate-700 dark:text-slate-200">{startItem.toLocaleString('id-ID')}–{endItem.toLocaleString('id-ID')}</strong> dari{' '}
            <strong className="text-slate-700 dark:text-slate-200">{total.toLocaleString('id-ID')}</strong> anggota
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
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-gold dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            aria-label="Halaman sebelumnya"
            className="rounded-lg border border-slate-300 p-2 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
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
                    item === page
                      ? 'bg-navy text-white dark:bg-gold dark:text-navy-900'
                      : 'border border-slate-200 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800'
                  }`}
                >
                  {item + 1}
                </button>
              ),
            )}
          </div>

          <span className="px-2 text-xs sm:hidden">
            Hal. {page + 1} / {totalPages}
          </span>

          <button
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Halaman berikutnya"
            className="rounded-lg border border-slate-300 p-2 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {formFor && (
        <MemberFormModal
          member={formFor === 'new' ? null : formFor}
          dpds={dpds}
          onClose={() => setFormFor(null)}
          onSaved={() => {
            setFormFor(null)
            reload()
          }}
        />
      )}
      {importOpen && (
        <ImportCsvModal
          dpds={dpds}
          onClose={() => setImportOpen(false)}
          onImported={() => {
            setImportOpen(false)
            reload()
          }}
        />
      )}
      {detail && <MemberDetailModal member={detail} dpdName={dpdName(detail.dpd_id)} onClose={() => setDetail(null)} />}
      {ktaFor && <KtaModal member={ktaFor} dpdName={dpdName(ktaFor.dpd_id)} onClose={() => setKtaFor(null)} />}
      {toDelete && (
        <ConfirmModal
          title="Hapus Anggota"
          message={`Yakin ingin menghapus "${formatCompanyName(toDelete.nama_perusahaan, toDelete.badan_usaha)}"? Tindakan ini tidak dapat dibatalkan.`}
          confirmLabel="Hapus"
          busy={deleting}
          onConfirm={() => void confirmDelete()}
          onClose={() => setToDelete(null)}
        />
      )}
      {bulkDeleteConfirm && (
        <ConfirmModal
          title="Hapus Massal Anggota"
          message={`Yakin ingin menghapus ${selectedIds.size} anggota yang terpilih? Semua data dan berkas terkait akan dihapus permanen.`}
          confirmLabel={`Hapus ${selectedIds.size} Anggota`}
          busy={bulkBusy}
          onConfirm={() => void handleBulkDelete()}
          onClose={() => setBulkDeleteConfirm(false)}
        />
      )}
    </div>
  )
}
