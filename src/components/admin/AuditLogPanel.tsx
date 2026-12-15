import { useCallback, useEffect, useMemo, useState } from 'react'
import { Eye, History, Loader2, Search } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { AUDIT_MODULES } from '../../utils/auditLogger'
import type { AuditModule } from '../../utils/auditLogger'
import { ROLE_LABELS } from '../../types'
import type { UserRole } from '../../types'

interface RawAuditLog {
  id: string | number
  created_at?: string | null
  module?: string | null
  action?: string | null
  target_id?: string | null
  target_label?: string | null
  user_id?: string | null
  user_email?: string | null
  user_name?: string | null
  user_role?: string | null
  details?: Record<string, unknown> | null
  actor_name?: string | null
  summary?: string | null
}

interface NormalizedAuditLog {
  id: string
  createdAt: string | null
  module: AuditModule
  action: string
  targetId: string | null
  targetLabel: string
  userName: string
  userEmail: string | null
  userRoleLabel: string | null
  details: Record<string, unknown> | null
}

const AUDIT_SELECT_TIERS = [
  'id, created_at, module, action, target_id, target_label, user_id, user_email, user_name, user_role, details, actor_name, summary',
  'id, created_at, module, action, target_id, target_label, user_id, user_email, user_name, user_role, details',
  'id, created_at, actor_name, action, summary',
] as const

const MODULE_BADGE_STYLES: Record<AuditModule, string> = {
  Keanggotaan:
    'bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/30',
  'Portal Mandiri Anggota':
    'bg-cyan-100 text-cyan-800 ring-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-300 dark:ring-cyan-500/30',
  'Tata Kelola DPD':
    'bg-indigo-100 text-indigo-800 ring-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30',
  'Helpdesk & Aspirasi':
    'bg-amber-100 text-amber-900 ring-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/30',
  'Manajemen User':
    'bg-purple-100 text-purple-800 ring-purple-200 dark:bg-purple-500/20 dark:text-purple-300 dark:ring-purple-500/30',
  'Youth HIMKI':
    'bg-rose-100 text-rose-800 ring-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-500/30',
  'Sistem & Backup':
    'bg-sky-100 text-sky-800 ring-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-500/30',
}

function normalizeModule(raw?: string | null): AuditModule {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return 'Keanggotaan'
  const exact = AUDIT_MODULES.find((m) => m.toLowerCase() === trimmed.toLowerCase())
  return exact ?? 'Keanggotaan'
}

function resolveRoleLabel(role?: string | null): string | null {
  if (!role) return null
  if (role in ROLE_LABELS) return ROLE_LABELS[role as UserRole]
  return role
}

function getActionBadgeStyle(action: string): string {
  const a = action.toLowerCase()
  if (a.includes('hapus') || a.includes('delete') || a.includes('reset')) {
    return 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
  }
  if (a.includes('buat') || a.includes('tambah') || a.includes('unggah') || a.includes('import') || a === 'insert') {
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
  }
  if (a.includes('eskalasi') || a.includes('status') || a.includes('export') || a.includes('unduh') || a.includes('akses') || a.includes('lihat')) {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
  }
  return 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
}

function formatTimeWib(iso?: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return `${new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(d)} WIB`
}

function formatDetailKey(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatDetailValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '-'
  if (Array.isArray(val)) return val.map((v) => String(v)).join(', ')
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak'
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val)
}

export default function AuditLogPanel() {
  const toast = useToast()
  const [logs, setLogs] = useState<NormalizedAuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [moduleFilter, setModuleFilter] = useState<'ALL' | AuditModule>('ALL')
  const [search, setSearch] = useState('')
  const [detailLog, setDetailLog] = useState<NormalizedAuditLog | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      let rows: RawAuditLog[] | null = null
      let lastErr: string | null = null

      for (const cols of AUDIT_SELECT_TIERS) {
        const { data, error } = await supabase
          .from('audit_logs')
          .select(cols)
          .order('created_at', { ascending: false })
          .limit(150)

        if (!error) {
          rows = (data ?? []) as unknown as RawAuditLog[]
          lastErr = null
          break
        }
        lastErr = error.message
      }

      if (lastErr) {
        toast.error(`Gagal memuat audit log: ${lastErr}`)
        setLogs([])
      } else {
        const normalized: NormalizedAuditLog[] = (rows ?? []).map((r) => ({
          id: String(r.id),
          createdAt: r.created_at ?? null,
          module: normalizeModule(r.module),
          action: (r.action ?? '-').trim() || '-',
          targetId: r.target_id ?? null,
          targetLabel: (r.target_label ?? r.summary ?? '-').trim() || '-',
          userName: (r.user_name ?? r.actor_name ?? 'Sistem').trim() || 'Sistem',
          userEmail: r.user_email ?? null,
          userRoleLabel: resolveRoleLabel(r.user_role),
          details:
            r.details && typeof r.details === 'object' && !Array.isArray(r.details)
              ? r.details
              : null,
        }))
        setLogs(normalized)
      }
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  const moduleCounts = useMemo(() => {
    const counts: Record<AuditModule, number> = {
      Keanggotaan: 0,
      'Portal Mandiri Anggota': 0,
      'Tata Kelola DPD': 0,
      'Helpdesk & Aspirasi': 0,
      'Manajemen User': 0,
      'Youth HIMKI': 0,
      'Sistem & Backup': 0,
    }
    for (const l of logs) counts[l.module]++
    return counts
  }, [logs])

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return logs.filter((l) => {
      if (moduleFilter !== 'ALL' && l.module !== moduleFilter) return false
      if (q) {
        const hay = `${l.module} ${l.userName} ${l.userEmail ?? ''} ${l.action} ${l.targetLabel}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [logs, moduleFilter, search])

  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <History className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Riwayat Aktivitas (Audit Log)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Menampilkan {filteredLogs.length.toLocaleString('id-ID')} dari {logs.length.toLocaleString('id-ID')} aktivitas terbaru lintas modul
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pelaku, aksi, atau target…"
            className="input-base py-2 pl-9 text-xs"
          />
        </div>
      </div>

      {/* Filter Pill Kategori Modul */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setModuleFilter('ALL')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            moduleFilter === 'ALL'
              ? 'tab-accent-active shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300 dark:hover:bg-[#1F3834]'
          }`}
        >
          <span>Semua Modul</span>
          <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] font-bold dark:bg-white/15">
            {logs.length}
          </span>
        </button>

        {AUDIT_MODULES.map((mod) => {
          const active = moduleFilter === mod
          return (
            <button
              key={mod}
              type="button"
              onClick={() => setModuleFilter(mod)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'tab-accent-active shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300 dark:hover:bg-[#1F3834]'
              }`}
            >
              <span>{mod}</span>
              <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] font-bold dark:bg-white/15">
                {moduleCounts[mod]}
              </span>
            </button>
          )
        })}
      </div>

      {loading && logs.length === 0 ? (
        <div className="flex justify-center p-10">
          <Loader2 className="h-6 w-6 animate-spin text-gold" />
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
          {logs.length === 0
            ? 'Belum ada aktivitas tercatat.'
            : 'Tidak ada riwayat aktivitas yang cocok dengan filter modul/pencarian.'}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden max-h-[34rem] overflow-auto rounded-xl border border-slate-200 dark:border-[#1F3834] md:block">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-[#0D1917] dark:text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5">Waktu (WIB)</th>
                  <th className="px-3.5 py-2.5">Modul</th>
                  <th className="px-3.5 py-2.5">Pelaku &amp; Peran</th>
                  <th className="px-3.5 py-2.5">Aksi</th>
                  <th className="px-3.5 py-2.5">Target Objek</th>
                  <th className="px-3.5 py-2.5 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1F3834]">
                {filteredLogs.map((l) => (
                  <tr
                    key={l.id}
                    className="transition hover:bg-slate-50/80 dark:hover:bg-[#1F3834]/40"
                  >
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                      {formatTimeWib(l.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${MODULE_BADGE_STYLES[l.module]}`}
                      >
                        {l.module}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {l.userName}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {l.userRoleLabel && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {l.userRoleLabel}
                          </span>
                        )}
                        {l.userEmail && <span className="truncate">{l.userEmail}</span>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getActionBadgeStyle(l.action)}`}
                      >
                        {l.action}
                      </span>
                    </td>
                    <td className="max-w-xs px-3.5 py-2.5 text-slate-700 dark:text-slate-200">
                      <span className="line-clamp-2" title={l.targetLabel}>
                        {l.targetLabel}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      {l.details && Object.keys(l.details).length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setDetailLog(l)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200 dark:hover:bg-[#1F3834]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detail
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {filteredLogs.map((l) => (
              <div
                key={l.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-[#F7F8F6]/60 p-3.5 text-xs dark:border-[#1F3834] dark:bg-[#0D1917]/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${MODULE_BADGE_STYLES[l.module]}`}
                  >
                    {l.module}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatTimeWib(l.createdAt)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${getActionBadgeStyle(l.action)}`}
                  >
                    {l.action}
                  </span>
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">{l.targetLabel}</div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 dark:border-[#1F3834]">
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    <strong>{l.userName}</strong>
                    {l.userRoleLabel ? ` · ${l.userRoleLabel}` : ''}
                  </div>
                  {l.details && Object.keys(l.details).length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDetailLog(l)}
                      className="inline-flex items-center gap-1 font-semibold underline"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      <Eye className="h-3.5 w-3.5" /> Detail
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Modal Detail Ringkasan Perubahan */}
      {detailLog && (
        <Modal
          title="Detail Aktivitas Audit Log"
          onClose={() => setDetailLog(null)}
          footer={
            <button
              type="button"
              onClick={() => setDetailLog(null)}
              className="btn-primary text-xs"
            >
              Tutup
            </button>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${MODULE_BADGE_STYLES[detailLog.module]}`}
              >
                {detailLog.module}
              </span>
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getActionBadgeStyle(detailLog.action)}`}
              >
                {detailLog.action}
              </span>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-[#F7F8F6] p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Target Objek:</span>{' '}
                <strong className="text-slate-900 dark:text-white">{detailLog.targetLabel}</strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Pelaku:</span>{' '}
                <strong className="text-slate-900 dark:text-white">{detailLog.userName}</strong>
                {detailLog.userRoleLabel ? ` (${detailLog.userRoleLabel})` : ''}
                {detailLog.userEmail ? ` · ${detailLog.userEmail}` : ''}
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Waktu:</span>{' '}
                <strong className="text-slate-900 dark:text-white">
                  {formatTimeWib(detailLog.createdAt)}
                </strong>
              </div>
              {detailLog.targetId && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">ID Target:</span>{' '}
                  <code className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {detailLog.targetId}
                  </code>
                </div>
              )}
            </div>

            {detailLog.details && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Ringkasan Perubahan &amp; Metadata
                </div>
                <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 dark:divide-[#1F3834] dark:border-[#1F3834]">
                  {Object.entries(detailLog.details)
                    .filter(([, v]) => v !== undefined)
                    .map(([k, v]) => (
                      <div
                        key={k}
                        className="flex flex-col gap-0.5 bg-white px-3.5 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 dark:bg-[#132421]"
                      >
                        <span className="shrink-0 font-semibold text-slate-600 dark:text-slate-300">
                          {formatDetailKey(k)}
                        </span>
                        <span className="break-words text-slate-900 sm:text-right dark:text-slate-100">
                          {formatDetailValue(v)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
