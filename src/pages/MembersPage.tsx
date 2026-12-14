import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import {
  CompanyLogo,
  CompletenessMiniBar,
  EksporBadge,
  IuranBadge,
  normalizeRiwayatPartisipasi,
  ProgramBadges,
  SkalaBadge,
  StatusBadge,
} from '../components/members/MemberParts'
import MemberFormModal from '../components/members/MemberFormModal'
import MemberDetailModal from '../components/members/MemberDetailModal'
import ConfirmModal from '../components/members/ConfirmModal'
import BulkEditModal from '../components/members/BulkEditModal'
import BulkDeleteModal from '../components/members/BulkDeleteModal'
import { supabase } from '../lib/supabase'
import { exportAnggotaToCsv, exportAnggotaToWixJson } from '../lib/exportAnggota'
import { formatCompanyName } from '../lib/formatCompany'
import { maskEmail, maskPhone } from '../lib/mask'
import { calculateMemberCompleteness } from '../utils/completeness'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { useToast } from '../context/ToastContext'
import { BADAN_USAHA, PROGRAM_PARTISIPASI_OPTIONS, SKALA_USAHA, STATUS_KEANGGOTAAN } from '../types/anggota'
import type { Anggota } from '../types/anggota'
import type { Dpd } from '../types'

const ImportCsvModal = lazy(() => import('../components/members/ImportCsvModal'))
const KtaModal = lazy(() => import('../components/members/KtaModal'))

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

// Kolom minimal untuk tampilan tabel utama & kalkulasi skor kelengkapan (hemat Supabase egress)
const MEMBER_LIST_COLS =
  'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, status_keanggotaan, is_ekspor, logo_url, created_at, tahun_berdiri, nomor_npwp, nama_owner, kategori_produk, bidang_usaha, kapasitas_container_bulan, tenaga_kerja_tetap, sertifikat_dimiliki, status_iuran, tahun_iuran_terakhir, riwayat_partisipasi'
const MEMBER_LIST_COLS_FALLBACK =
  'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, status_keanggotaan, logo_url, created_at'
const MEMBER_EXPORT_COLS =
  'id, nomor_anggota, nama_perusahaan, badan_usaha, skala_usaha, dpd_id, kota_kabupaten, alamat_lengkap, nama_pic, email_utama, telepon_pic, website_url, katalog_url, status_keanggotaan, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, logo_url'
const MEMBER_FULL_COLS =
  'id, user_id, nomor_anggota, nama_perusahaan, badan_usaha, skala_usaha, dpd_id, alamat_lengkap, kota_kabupaten, email_utama, telepon_pic, nama_pic, website_url, katalog_url, status_keanggotaan, logo_url, dokumen_legalitas_url, tanggal_terbit_kta, berlaku_sampai, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, created_at, status_badan_usaha, tahun_berdiri, nomor_npwp, alamat_npwp, fax_kantor, alamat_pabrik, alamat_showroom, nama_owner, no_hp_owner, omset_tahunan_idr, pasar_dalam_negeri_persen, pasar_luar_negeri_persen, bidang_usaha, produk_detail, merek_produk, kategori_produk, kebutuhan_bahan_baku, kapasitas_pcs_bulan, kapasitas_container_bulan, tenaga_kerja_tetap, tenaga_kerja_tidak_tetap, dokumen_legalitas, sertifikat_dimiliki, foto_produk_urls, status_iuran, tahun_iuran_terakhir, riwayat_partisipasi'
const MEMBER_FULL_COLS_FALLBACK =
  'id, nomor_anggota, nama_perusahaan, badan_usaha, skala_usaha, dpd_id, alamat_lengkap, kota_kabupaten, email_utama, telepon_pic, nama_pic, website_url, katalog_url, status_keanggotaan, logo_url, dokumen_legalitas_url, tanggal_terbit_kta, berlaku_sampai, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, created_at'

interface Filters {
  search: string
  dpd: string
  badan: string
  skala: string
  status: string
  ekspor: string
  completeness: string
  program: string
}
const EMPTY: Filters = { search: '', dpd: '', badan: '', skala: '', status: '', ekspor: '', completeness: '', program: '' }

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
  const isSuperadmin = profile?.role === 'superadmin_dpp'
  const isAdminDpd = profile?.role === 'admin_dpd'
  const lockedDpd = isAdminDpd ? (profile?.dpd_id ?? '') : ''

  const [searchParams, setSearchParams] = useSearchParams()
  const [dpds, setDpds] = useState<Dpd[]>([])
  const [filters, setFilters] = useState<Filters>(() => {
    const statusParam = searchParams.get('status') ?? ''
    const dpdParam = searchParams.get('dpd') ?? ''
    const filterParam = searchParams.get('filter') ?? ''
    const validStatus = (STATUS_KEANGGOTAAN as readonly string[]).includes(statusParam) ? statusParam : ''
    const validCompleteness = filterParam === 'incomplete' || filterParam === 'complete' ? filterParam : ''
    return { ...EMPTY, status: validStatus, dpd: isAdminDpd ? '' : dpdParam, completeness: validCompleteness }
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
  const [loadingModalId, setLoadingModalId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<Anggota | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState<'csv' | 'json' | null>(null)

  // Bulk selection & actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [bulkEditOpen, setBulkEditOpen] = useState(false)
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

    const runPagedQuery = async (cols: string) => {
      let q = supabase.from('anggota').select(cols, { count: 'exact' })
      if (effectiveDpd) q = q.eq('dpd_id', effectiveDpd)
      if (filters.badan) q = q.eq('badan_usaha', filters.badan)
      if (filters.skala) q = q.eq('skala_usaha', filters.skala)
      if (filters.status) q = q.eq('status_keanggotaan', filters.status)
      if (filters.ekspor === 'ekspor') q = q.eq('is_ekspor', true)
      else if (filters.ekspor === 'lokal') q = q.or('is_ekspor.is.null,is_ekspor.eq.false')
      if (debouncedSearch) {
        const s = debouncedSearch.replace(/[,()%*\\]/g, ' ').trim()
        if (s) {
          q = q.or(
            `nama_perusahaan.ilike.%${s}%,nomor_anggota.ilike.%${s}%,kota_kabupaten.ilike.%${s}%,nama_pic.ilike.%${s}%`,
          )
        }
      }
      return q
        .order('nama_perusahaan')
        .range(page * pageSize, page * pageSize + pageSize - 1)
    }

    const runClientFilteredQuery = async (cols: string) => {
      const batchSize = 1000
      const all: Anggota[] = []
      let from = 0
      while (true) {
        let q = supabase.from('anggota').select(cols)
        if (effectiveDpd) q = q.eq('dpd_id', effectiveDpd)
        if (filters.badan) q = q.eq('badan_usaha', filters.badan)
        if (filters.skala) q = q.eq('skala_usaha', filters.skala)
        if (filters.status) q = q.eq('status_keanggotaan', filters.status)
        if (filters.ekspor === 'ekspor') q = q.eq('is_ekspor', true)
        else if (filters.ekspor === 'lokal') q = q.or('is_ekspor.is.null,is_ekspor.eq.false')
        if (debouncedSearch) {
          const s = debouncedSearch.replace(/[,()%*\\]/g, ' ').trim()
          if (s) {
            q = q.or(
              `nama_perusahaan.ilike.%${s}%,nomor_anggota.ilike.%${s}%,kota_kabupaten.ilike.%${s}%,nama_pic.ilike.%${s}%`,
            )
          }
        }
        const { data, error } = await q.order('nama_perusahaan').range(from, from + batchSize - 1)
        if (error) return { data: null, count: 0, error }
        const batch = (data ?? []) as unknown as Anggota[]
        all.push(...batch)
        if (batch.length < batchSize) break
        from += batchSize
      }
      const matched = all.filter((m) => {
        if (filters.completeness) {
          const { score } = calculateMemberCompleteness(m)
          const compOk = filters.completeness === 'complete' ? score >= 80 : score < 80
          if (!compOk) return false
        }
        if (filters.program) {
          const list = normalizeRiwayatPartisipasi(m.riwayat_partisipasi)
          if (filters.program === 'pernah' && list.length === 0) return false
          if (filters.program === 'belum' && list.length > 0) return false
          if (
            filters.program !== 'pernah' &&
            filters.program !== 'belum' &&
            !list.some((p) => p.kategori === filters.program)
          ) {
            return false
          }
        }
        return true
      })
      return {
        data: matched.slice(page * pageSize, page * pageSize + pageSize),
        count: matched.length,
        error: null,
      }
    }

    void (async () => {
      const runner = filters.completeness || filters.program ? runClientFilteredQuery : runPagedQuery
      let res = await runner(MEMBER_LIST_COLS)
      if (res.error) {
        res = await runner(MEMBER_LIST_COLS_FALLBACK)
      }
      if (id !== reqId.current) return
      if (res.error) toast.error(`Gagal memuat anggota: ${res.error.message}`)
      else {
        setRows((res.data ?? []) as unknown as Anggota[])
        setTotal(res.count ?? 0)
      }
      setLoading(false)
    })()
  }, [
    profile,
    isAdminDpd,
    lockedDpd,
    effectiveDpd,
    filters.badan,
    filters.skala,
    filters.status,
    filters.ekspor,
    filters.completeness,
    filters.program,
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
    if (k === 'status' || k === 'dpd' || k === 'completeness') {
      const next = new URLSearchParams(searchParams)
      const paramKey = k === 'completeness' ? 'filter' : k
      if (v) next.set(paramKey, v)
      else next.delete(paramKey)
      setSearchParams(next, { replace: true })
    }
    if (k !== 'search') setPage(0)
  }
  const hasActive = Boolean(
    filters.search ||
      filters.badan ||
      filters.skala ||
      filters.status ||
      filters.ekspor ||
      filters.completeness ||
      filters.program ||
      (!isAdminDpd && filters.dpd),
  )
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
      let q = supabase.from('anggota').select(MEMBER_EXPORT_COLS)
      if (effectiveDpd) q = q.eq('dpd_id', effectiveDpd)
      if (filters.badan) q = q.eq('badan_usaha', filters.badan)
      if (filters.skala) q = q.eq('skala_usaha', filters.skala)
      if (filters.status) q = q.eq('status_keanggotaan', filters.status)
      if (filters.ekspor === 'ekspor') q = q.eq('is_ekspor', true)
      else if (filters.ekspor === 'lokal') q = q.or('is_ekspor.is.null,is_ekspor.eq.false')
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
      const batch = (data ?? []) as unknown as Anggota[]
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

  // Muat detail lengkap anggota hanya saat modal Detail / Edit / KTA dibuka
  const openWithFullRecord = async (m: Anggota, target: 'detail' | 'edit' | 'kta') => {
    setLoadingModalId(m.id)
    try {
      let res = await supabase
        .from('anggota')
        .select(MEMBER_FULL_COLS)
        .eq('id', m.id)
        .single()
      if (res.error) {
        res = await supabase
          .from('anggota')
          .select(MEMBER_FULL_COLS_FALLBACK)
          .eq('id', m.id)
          .single()
      }
      const fullRecord = !res.error && res.data ? (res.data as unknown as Anggota) : m
      if (target === 'detail') setDetail(fullRecord)
      else if (target === 'edit') setFormFor(fullRecord)
      else setKtaFor(fullRecord)
    } finally {
      setLoadingModalId(null)
    }
  }

  const cleanupFilesByIds = async (ids: string[]) => {
    const { data } = await supabase
      .from('anggota')
      .select('logo_url, dokumen_legalitas_url, foto_produk_urls')
      .in('id', ids)
    const targets = (data ?? []) as {
      logo_url: string | null
      dokumen_legalitas_url: string | null
      foto_produk_urls?: string[] | null
    }[]
    const docPaths = targets
      .map((m) => m.dokumen_legalitas_url)
      .filter((p): p is string => Boolean(p))
    const dokumenPaths = docPaths.filter((p) => p.startsWith('legalitas/'))
    const legacyPaths = docPaths.filter((p) => !p.startsWith('legalitas/'))
    if (dokumenPaths.length > 0) {
      await supabase.storage.from('himki-dokumen').remove(dokumenPaths)
    }
    if (legacyPaths.length > 0) {
      await supabase.storage.from('himki-legalitas').remove(legacyPaths)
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
    const produkMarker = '/himki-produk/'
    const produkPaths = targets
      .flatMap((m) => m.foto_produk_urls ?? [])
      .map((u) => {
        const i = u.indexOf(produkMarker)
        return i >= 0 ? u.slice(i + produkMarker.length).split('?')[0] : null
      })
      .filter((p): p is string => Boolean(p))
    if (produkPaths.length > 0) {
      await supabase.storage.from('himki-produk').remove(produkPaths)
    }
  }

  const handleDeleteMember = async () => {
    if (profile?.role !== 'superadmin_dpp') {
      toast.error('Akses ditolak. Penghapusan data anggota hanya dapat dilakukan oleh Superadmin IT.')
      setToDelete(null)
      return
    }
    if (!toDelete) return
    setDeleting(true)
    await cleanupFilesByIds([toDelete.id])
    const { error } = await supabase.from('anggota').delete().eq('id', toDelete.id)
    if (error) {
      toast.error(`Gagal menghapus: ${error.message}`)
    } else {
      toast.success(`${formatCompanyName(toDelete.nama_perusahaan, toDelete.badan_usaha)} berhasil dihapus.`)
      if (rows.length === 1 && page > 0) setPage((p) => p - 1)
      reload()
    }
    setDeleting(false)
    setToDelete(null)
  }

  const handleBulkDelete = async () => {
    if (profile?.role !== 'superadmin_dpp') {
      toast.error('Akses ditolak. Penghapusan massal anggota hanya dapat dilakukan oleh Superadmin IT.')
      setBulkDeleteConfirm(false)
      return
    }
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    setBulkBusy(true)
    await cleanupFilesByIds(ids)
    const { error } = await supabase.from('anggota').delete().in('id', ids)
    if (error) {
      toast.error(`Gagal menghapus massal: ${error.message}`)
    } else {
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

  const Actions = ({ m }: { m: Anggota }) => {
    const busyRow = loadingModalId === m.id
    return (
      <div className="flex items-center gap-1">
        <button title="Detail" aria-label="Detail" disabled={busyRow} onClick={() => void openWithFullRecord(m, 'detail')} className="rounded p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800">
          {busyRow ? <Loader2 className="h-4 w-4 animate-spin text-gold" /> : <Eye className="h-4 w-4" />}
        </button>
        <button title="Lihat KTA" aria-label="Lihat KTA" disabled={busyRow} onClick={() => void openWithFullRecord(m, 'kta')} className="rounded p-2 text-[#0D6E62] hover:bg-teal-50 disabled:opacity-50 dark:text-[#2DD4BF] dark:hover:bg-[#1F3834]"><Award className="h-4 w-4" /></button>
        <button title="Edit" aria-label="Edit" disabled={busyRow} onClick={() => void openWithFullRecord(m, 'edit')} className="rounded p-2 text-navy hover:bg-navy-50 disabled:opacity-50 dark:text-gold dark:hover:bg-slate-800"><Pencil className="h-4 w-4" /></button>
        {isSuperadmin && (
          <button title="Hapus" aria-label="Hapus" disabled={busyRow} onClick={() => setToDelete(m)} className="rounded p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-950/40"><Trash2 className="h-4 w-4" /></button>
        )}
      </div>
    )
  }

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
          {profile?.role === 'superadmin_dpp' && (
            <button
              type="button"
              onClick={() => void handleExport('json')}
              disabled={Boolean(exporting) || total === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200 dark:hover:bg-[#1F3834]"
            >
              {exporting === 'json' ? <Loader2 className="h-4 w-4 animate-spin text-gold" /> : <FileJson className="h-4 w-4 text-gold-600 dark:text-gold" />}
              Export JSON Wix CMS
            </button>
          )}
          <button onClick={() => setFormFor('new')} className="btn-primary" disabled={isAdminDpd && !lockedDpd}>
            <Plus className="h-4 w-4" /> Tambah Anggota
          </button>
        </div>
      </div>

      {isAdminDpd && !lockedDpd && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          Akun Anda belum terhubung ke DPD. Hubungi DPP.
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
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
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
          <select value={filters.ekspor} onChange={(e) => setFilter('ekspor', e.target.value)} aria-label="Filter Orientasi Pasar" className="input-base">
            <option value="">Semua Orientasi</option>
            <option value="ekspor">Eksportir</option>
            <option value="lokal">Pasar Lokal</option>
          </select>
          <select value={filters.completeness} onChange={(e) => setFilter('completeness', e.target.value)} aria-label="Filter Kelengkapan Data" className="input-base">
            <option value="">Semua Kelengkapan</option>
            <option value="complete">Data Lengkap (≥ 80%)</option>
            <option value="incomplete">Belum Lengkap (&lt; 80%)</option>
          </select>
          <select value={filters.program} onChange={(e) => setFilter('program', e.target.value)} aria-label="Filter Partisipasi Program" className="input-base">
            <option value="">Semua Partisipasi</option>
            <option value="pernah">Pernah Ikut Pameran/Program</option>
            <option value="belum">Belum Pernah Ikut Program</option>
            <optgroup label="Kategori Program">
              {PROGRAM_PARTISIPASI_OPTIONS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </optgroup>
          </select>
        </div>
        {hasActive && (
          <button onClick={reset} className="inline-flex items-center gap-2 text-sm font-medium text-red-600 hover:underline">
            <FilterX className="h-4 w-4" /> Reset Filter
          </button>
        )}
      </div>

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
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <span>{m.nomor_anggota}</span>
                                <EksporBadge isEkspor={m.is_ekspor} />
                                <IuranBadge status={m.status_iuran} tahun={m.tahun_iuran_terakhir} hideWhenEmpty />
                              </div>
                              <ProgramBadges items={m.riwayat_partisipasi} max={2} />
                              {m.kategori_produk && (
                                <div className="mt-0.5 max-w-xs truncate text-[11px] text-slate-400" title={m.kategori_produk}>
                                  {m.kategori_produk}
                                </div>
                              )}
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
                        <td className="px-4 py-3">
                          <StatusBadge value={m.status_keanggotaan} />
                          <CompletenessMiniBar member={m} />
                        </td>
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
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <SkalaBadge value={m.skala_usaha} />
                      <StatusBadge value={m.status_keanggotaan} />
                      <EksporBadge isEkspor={m.is_ekspor} />
                      <IuranBadge status={m.status_iuran} tahun={m.tahun_iuran_terakhir} hideWhenEmpty />
                    </div>
                    <ProgramBadges items={m.riwayat_partisipasi} max={3} />
                    <CompletenessMiniBar member={m} />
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
                      ? 'bg-[#0D6E62] text-white dark:bg-[#D4A338] dark:text-[#08473F]'
                      : 'border border-slate-200 hover:bg-slate-100 dark:border-[#1F3834] dark:hover:bg-[#1F3834]'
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
        <Suspense fallback={null}>
          <ImportCsvModal
            dpds={dpds}
            onClose={() => setImportOpen(false)}
            onImported={() => {
              setImportOpen(false)
              reload()
            }}
          />
        </Suspense>
      )}
      {detail && (
        <MemberDetailModal
          member={detail}
          dpdName={dpdName(detail.dpd_id)}
          onClose={() => setDetail(null)}
          onOpenKta={(m) => setKtaFor(m)}
          onAccountReset={() => {
            setDetail((prev) => (prev ? { ...prev, user_id: null } : null))
            reload()
          }}
        />
      )}
      {ktaFor && (
        <Suspense fallback={null}>
          <KtaModal member={ktaFor} dpdName={dpdName(ktaFor.dpd_id)} onClose={() => setKtaFor(null)} />
        </Suspense>
      )}
      {toDelete && isSuperadmin && (
        <ConfirmModal
          title="Hapus Anggota"
          message={`Yakin ingin menghapus "${formatCompanyName(toDelete.nama_perusahaan, toDelete.badan_usaha)}"? Tindakan ini tidak dapat dibatalkan.`}
          confirmLabel="Hapus"
          busy={deleting}
          onConfirm={() => void handleDeleteMember()}
          onClose={() => setToDelete(null)}
        />
      )}
      {/* Floating Bulk Action Toolbar */}
      {selectedIds.size > 0 && (
        <div
          role="region"
          aria-label="Aksi massal anggota"
          className="fixed bottom-20 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0B5E54] px-4 py-3 text-white shadow-2xl ring-1 ring-white/15 dark:bg-[#08473F] lg:bottom-6"
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-[#D4A338] px-2 text-xs font-bold text-[#08473F]">
              {selectedIds.size}
            </span>
            <span className="flex items-center gap-1.5">
              <CheckSquare className="h-4 w-4 text-[#D4A338]" />
              anggota terpilih
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4A338] px-3.5 py-2 text-xs font-bold text-[#08473F] shadow-sm transition hover:bg-[#E3BC5A]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Massal (Bulk Edit)
            </button>
            {isSuperadmin && (
              <button
                type="button"
                onClick={() => setBulkDeleteConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus Terpilih
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-lg px-2.5 py-2 text-xs font-medium text-teal-100 transition hover:bg-white/10 hover:text-white"
            >
              Batal Pilihan
            </button>
          </div>
        </div>
      )}

      {bulkEditOpen && (
        <BulkEditModal
          selectedIds={Array.from(selectedIds)}
          dpds={dpds}
          onClose={() => setBulkEditOpen(false)}
          onSaved={() => {
            setBulkEditOpen(false)
            setSelectedIds(new Set())
            reload()
          }}
        />
      )}
      {bulkDeleteConfirm && isSuperadmin && (
        <BulkDeleteModal
          count={selectedIds.size}
          busy={bulkBusy}
          onConfirm={() => void handleBulkDelete()}
          onClose={() => setBulkDeleteConfirm(false)}
        />
      )}
    </div>
  )
}
