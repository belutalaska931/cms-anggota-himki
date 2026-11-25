import { useCallback, useEffect, useState } from 'react'
import { History, Loader2, RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'

interface AuditLog {
  id: string | number
  created_at?: string | null
  actor_name?: string | null
  action?: string | null
  summary?: string | null
}

const actionStyle: Record<string, string> = {
  INSERT: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  UPDATE: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  DELETE: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
}

function formatTime(iso?: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return `${new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(d)} WIB`
}

export default function AuditLogPanel() {
  const toast = useToast()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('audit_logs')
      .select('id, created_at, actor_name, action, summary')
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) toast.error(`Gagal memuat audit log: ${error.message}`)
    else setLogs((data ?? []) as AuditLog[])
    setLoading(false)
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy dark:bg-gold/15 dark:text-gold">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-navy dark:text-white">Riwayat Aktivitas (Audit Log)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">50 aktivitas terbaru</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-gold' : ''}`} />
          Muat Ulang
        </button>
      </div>

      {loading && logs.length === 0 ? (
        <div className="flex justify-center p-8">
          <Loader2 className="h-5 w-5 animate-spin text-gold" />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Belum ada aktivitas tercatat.
        </div>
      ) : (
        <div className="max-h-[28rem] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">Waktu</th>
                <th className="px-3 py-2">Admin</th>
                <th className="px-3 py-2">Aksi</th>
                <th className="px-3 py-2">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l) => {
                const action = (l.action ?? '').toUpperCase()
                return (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-600 dark:text-slate-300">{formatTime(l.created_at)}</td>
                    <td className="px-3 py-2 font-medium">{l.actor_name || 'Sistem'}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${actionStyle[action] ?? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                        {action || '-'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{l.summary || '-'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
