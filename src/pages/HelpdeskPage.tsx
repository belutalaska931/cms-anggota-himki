import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Eye,
  FilterX,
  Inbox,
  LifeBuoy,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { TiketPrioritasBadge, TiketStatusBadge } from '../components/helpdesk/TicketBadges'
import TicketDetailModal from '../components/helpdesk/TicketDetailModal'
import CreateTicketModal from '../components/helpdesk/CreateTicketModal'
import { formatCompanyName } from '../lib/formatCompany'
import { formatLastLogin } from '../lib/kta'
import { useAuth } from '../context/AuthContext'
import { useDataCache } from '../context/DataCacheContext'
import { TIKET_KATEGORI, TIKET_STATUSES } from '../types/helpdesk'
import type { TiketAspirasi, TiketPrioritas, TiketStatus } from '../types/helpdesk'

export default function HelpdeskPage() {
  const { profile } = useAuth()
  const {
    anggotaList,
    dpdList,
    tiketList,
    tiketSchemaPending,
    tiketLoading,
    tiketRefreshing,
    tiketHasData,
    ensureFresh,
    ensureTiketFresh,
    invalidateTiket,
    upsertCachedTiket,
  } = useDataCache()

  const isAdminDpd = profile?.role === 'admin_dpd'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | TiketStatus | 'dpd_group' | 'dpp_group'>('')
  const [kategoriFilter, setKategoriFilter] = useState('')
  const [prioritasFilter, setPrioritasFilter] = useState<'' | TiketPrioritas>('')
  const [selectedTicket, setSelectedTicket] = useState<TiketAspirasi | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    ensureFresh()
    ensureTiketFresh()
  }, [ensureFresh, ensureTiketFresh])

  const showSkeleton = tiketLoading && !tiketHasData

  const dpdMap = useMemo(() => new Map(dpdList.map((d) => [d.id, d.name])), [dpdList])
  const anggotaMap = useMemo(() => new Map(anggotaList.map((a) => [a.id, a])), [anggotaList])

  const resolveCompany = (t: TiketAspirasi): string => {
    if (t.anggota?.nama_perusahaan) {
      return formatCompanyName(t.anggota.nama_perusahaan, t.anggota.badan_usaha ?? undefined)
    }
    const found = anggotaMap.get(t.anggota_id)
    if (found) return formatCompanyName(found.nama_perusahaan, found.badan_usaha)
    return 'Perusahaan Anggota'
  }

  const resolveDpd = (t: TiketAspirasi): string => t.dpd?.name ?? dpdMap.get(t.dpd_id) ?? 'DPD HIMKI'

  const kpi = useMemo(() => {
    const total = tiketList.length
    const dpdQueue = tiketList.filter(
      (t) => t.status === 'Menunggu Respon DPD' || t.status === 'Ditangani DPD',
    ).length
    const dppEscalated = tiketList.filter(
      (t) => t.status === 'Dieskalasi ke DPP' || t.status === 'Ditangani DPP',
    ).length
    const done = tiketList.filter((t) => t.status === 'Selesai').length
    const urgentActive = tiketList.filter(
      (t) => t.prioritas === 'Mendesak' && t.status !== 'Selesai',
    ).length
    return { total, dpdQueue, dppEscalated, done, urgentActive }
  }, [tiketList])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tiketList.filter((t) => {
      if (statusFilter === 'dpd_group') {
        if (t.status !== 'Menunggu Respon DPD' && t.status !== 'Ditangani DPD') return false
      } else if (statusFilter === 'dpp_group') {
        if (t.status !== 'Dieskalasi ke DPP' && t.status !== 'Ditangani DPP') return false
      } else if (statusFilter && t.status !== statusFilter) {
        return false
      }

      if (kategoriFilter && t.kategori !== kategoriFilter) return false
      if (prioritasFilter && t.prioritas !== prioritasFilter) return false

      if (q) {
        const company = resolveCompany(t).toLowerCase()
        const hay = `${t.kode_tiket} ${t.judul} ${company} ${resolveDpd(t)}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [tiketList, statusFilter, kategoriFilter, prioritasFilter, search, anggotaMap, dpdMap])

  const hasFilter = Boolean(search || statusFilter || kategoriFilter || prioritasFilter)
  const resetFilter = () => {
    setSearch('')
    setStatusFilter('')
    setKategoriFilter('')
    setPrioritasFilter('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Helpdesk & Aspirasi Anggota"
          subtitle={
            isAdminDpd
              ? 'Kelola aspirasi dan kendala regulasi anggota di wilayah DPD Anda, atau eskalasikan ke DPP Pusat bila memerlukan advokasi nasional.'
              : 'Pusat penanganan aspirasi dan eskalasi regulasi berjenjang (Anggota → 18 DPD → DPP Pusat).'
          }
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void invalidateTiket()}
            disabled={showSkeleton || tiketRefreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200 dark:hover:bg-[#1F3834]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${tiketRefreshing ? 'animate-spin text-gold' : ''}`} />
            Muat Ulang Data
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            disabled={tiketSchemaPending || anggotaList.length === 0}
            className="btn-primary text-xs"
          >
            <Plus className="h-4 w-4" />
            + Catat Aspirasi Anggota
          </button>
        </div>
      </div>

      {tiketSchemaPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>Tabel <code>tiket_aspirasi</code> belum tersedia di Supabase.</strong> Jalankan file migrasi{' '}
          <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono dark:bg-black/30">
            supabase/migrations/2026_helpdesk_tiket.sql
          </code>{' '}
          di Supabase SQL Editor untuk mengaktifkan modul Helpdesk &amp; Eskalasi Regulasi.
        </div>
      )}

      {/* 4 Kartu KPI Helpdesk */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter('')}
          className={`card p-4 text-left transition hover:ring-2 hover:ring-[#0D6E62]/40 ${
            statusFilter === '' ? 'ring-1 ring-[#0D6E62]/30' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tiket Masuk</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0D6E62] dark:bg-[#0D6E62]/20 dark:text-[#2DD4BF]">
              <Inbox className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {showSkeleton ? '—' : kpi.total}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {kpi.urgentActive > 0 ? `${kpi.urgentActive} tiket Mendesak masih aktif` : 'Semua prioritas terkendali'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter((prev) => (prev === 'dpd_group' ? '' : 'dpd_group'))}
          className={`card p-4 text-left transition hover:ring-2 hover:ring-amber-400/50 ${
            statusFilter === 'dpd_group' ? 'ring-2 ring-amber-500/70' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Menunggu / Ditangani DPD
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
              <Clock className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700 dark:text-amber-300">
            {showSkeleton ? '—' : kpi.dpdQueue}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Antrean respon &amp; tindak lanjut daerah
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter((prev) => (prev === 'dpp_group' ? '' : 'dpp_group'))}
          className={`card p-4 text-left transition hover:ring-2 hover:ring-rose-400/50 ${
            statusFilter === 'dpp_group' ? 'ring-2 ring-rose-500/70' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Dieskalasi ke DPP Pusat
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
              <ShieldAlert className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
            {showSkeleton ? '—' : kpi.dppEscalated}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Prioritas advokasi regulasi pusat
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter((prev) => (prev === 'Selesai' ? '' : 'Selesai'))}
          className={`card p-4 text-left transition hover:ring-2 hover:ring-emerald-400/50 ${
            statusFilter === 'Selesai' ? 'ring-2 ring-emerald-500/70' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Selesai Terpecahkan</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
              <CheckCircle2 className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {showSkeleton ? '—' : kpi.done}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {kpi.total > 0 ? `${Math.round((kpi.done / kpi.total) * 100)}% tingkat penyelesaian` : 'Belum ada tiket'}
          </div>
        </button>
      </div>

      {/* Filter & Pencarian */}
      <div className="card space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari Kode Tiket (HMK-XXXX), judul, atau nama perusahaan…"
              className="input-base pl-10"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | TiketStatus | 'dpd_group' | 'dpp_group')}
            aria-label="Filter Status Tiket"
            className="input-base"
          >
            <option value="">Semua Status</option>
            {TIKET_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={kategoriFilter}
            onChange={(e) => setKategoriFilter(e.target.value)}
            aria-label="Filter Kategori Tiket"
            className="input-base"
          >
            <option value="">Semua Kategori</option>
            {TIKET_KATEGORI.map((kat) => (
              <option key={kat} value={kat}>
                {kat}
              </option>
            ))}
          </select>

          <select
            value={prioritasFilter}
            onChange={(e) => setPrioritasFilter(e.target.value as '' | TiketPrioritas)}
            aria-label="Filter Prioritas Tiket"
            className="input-base"
          >
            <option value="">Semua Prioritas</option>
            <option value="Mendesak">Mendesak</option>
            <option value="Normal">Normal</option>
          </select>
        </div>

        {hasFilter && (
          <button
            type="button"
            onClick={resetFilter}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
          >
            <FilterX className="h-3.5 w-3.5" /> Reset Filter
          </button>
        )}
      </div>

      {/* Daftar Tiket */}
      {showSkeleton ? (
        <div className="card space-y-3 p-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100 dark:bg-[#0D1917]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <LifeBuoy className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {tiketList.length === 0 ? 'Belum ada tiket aspirasi masuk' : 'Tidak ada tiket yang cocok dengan filter'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {tiketList.length === 0
              ? 'Klik "+ Catat Aspirasi Anggota" untuk mencatat keluhan manual, atau tunggu pengajuan dari Portal Anggota.'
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
                  <th className="px-4 py-3">Kode &amp; Prioritas</th>
                  <th className="px-4 py-3">Perusahaan &amp; DPD</th>
                  <th className="px-4 py-3">Judul &amp; Kategori</th>
                  <th className="px-4 py-3">Status Eskalasi</th>
                  <th className="px-4 py-3">Waktu Masuk</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1F3834]">
                {filtered.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTicket(t)}
                    className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-[#1F3834]/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="font-mono text-xs font-bold text-[#08473F] dark:text-[#2DD4BF]">
                        {t.kode_tiket}
                      </div>
                      <div className="mt-1">
                        <TiketPrioritasBadge prioritas={t.prioritas} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{resolveCompany(t)}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{resolveDpd(t)}</div>
                    </td>
                    <td className="max-w-sm px-4 py-3.5">
                      <div className="line-clamp-1 font-semibold text-slate-800 dark:text-slate-100">{t.judul}</div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.kategori}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <TiketStatusBadge status={t.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatLastLogin(t.created_at)}
                    </td>
                    <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setSelectedTicket(t)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E62] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#095249] dark:bg-[#D4A338] dark:text-[#08473F] dark:hover:bg-[#E3BC5A]"
                      >
                        <Eye className="h-3.5 w-3.5" /> Tangani
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((t) => (
              <div
                key={t.id}
                onClick={() => setSelectedTicket(t)}
                className="card cursor-pointer space-y-2.5 p-4 active:scale-[0.99]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#08473F] dark:text-[#2DD4BF]">
                    {t.kode_tiket}
                  </span>
                  <TiketPrioritasBadge prioritas={t.prioritas} />
                </div>
                <div className="font-bold text-slate-900 dark:text-white">{t.judul}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {resolveCompany(t)} · {resolveDpd(t)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.kategori}</div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-[#1F3834]">
                  <TiketStatusBadge status={t.status} />
                  <span className="text-[11px] text-slate-400">{formatLastLogin(t.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {selectedTicket && (
        <TicketDetailModal
          ticket={selectedTicket}
          companyName={resolveCompany(selectedTicket)}
          dpdName={resolveDpd(selectedTicket)}
          onClose={() => setSelectedTicket(null)}
          onSaved={(updated) => {
            upsertCachedTiket(updated)
            setSelectedTicket(null)
            void invalidateTiket()
          }}
        />
      )}

      {createOpen && (
        <CreateTicketModal
          anggotaList={anggotaList}
          dpdList={dpdList}
          onClose={() => setCreateOpen(false)}
          onCreated={(created) => {
            upsertCachedTiket(created)
            setCreateOpen(false)
            void invalidateTiket()
          }}
        />
      )}
    </div>
  )
}
