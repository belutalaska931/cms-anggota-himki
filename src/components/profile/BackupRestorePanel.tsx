import { useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileJson,
  Loader2,
  ShieldAlert,
  Upload,
} from 'lucide-react'
import {
  BACKUP_TABLE_LABELS,
  BACKUP_TABLES,
  exportFullBackupJson,
  parseBackupJson,
  restoreFullBackup,
} from '../../lib/backupRestore'
import type { ParsedBackupPreview, RestoreProgress } from '../../lib/backupRestore'
import { useAuth } from '../../context/AuthContext'
import { useDataCache } from '../../context/DataCacheContext'
import { useToast } from '../../context/ToastContext'
import { logAuditActivity } from '../../utils/auditLogger'
import { sanitizeUserError, verifyActiveSessionRole } from '../../utils/security'

export default function BackupRestorePanel() {
  const { user, profile } = useAuth()
  const { invalidateAndRefetch, invalidateTiket, invalidateYouth } = useDataCache()
  const toast = useToast()

  // Export state
  const [exporting, setExporting] = useState(false)
  const [lastExportInfo, setLastExportInfo] = useState<string | null>(null)

  // Import / Restore state
  const [fileName, setFileName] = useState('')
  const [parseError, setParseError] = useState<string | null>(null)
  const [preview, setPreview] = useState<ParsedBackupPreview | null>(null)
  const [ackChecked, setAckChecked] = useState(false)
  const [confirmWord, setConfirmWord] = useState('')
  const [restoring, setRestoring] = useState(false)
  const [progress, setProgress] = useState<RestoreProgress | null>(null)
  const [restoreDoneMsg, setRestoreDoneMsg] = useState<string | null>(null)

  const handleExport = async () => {
    setExporting(true)
    setLastExportInfo(null)
    try {
      const authCheck = await verifyActiveSessionRole(['superadmin_dpp'])
      if (!authCheck.ok) {
        toast.error(authCheck.message)
        return
      }
      const res = await exportFullBackupJson({
        email: user?.email,
        full_name: profile?.full_name,
        role: profile?.role,
      })
      const total =
        res.counts.dpd +
        res.counts.anggota +
        res.counts.youth_members +
        res.counts.tiket_aspirasi
      const info = `Berhasil mengunduh ${res.filename} (${total.toLocaleString('id-ID')} total baris data).`
      setLastExportInfo(info)
      void logAuditActivity({
        module: 'Sistem & Backup',
        action: 'Export Full Backup JSON',
        targetLabel: res.filename,
        details: {
          total_baris: total,
          ...res.counts,
        },
      })
      toast.success(info)
    } catch (err) {
      toast.error(sanitizeUserError(err, 'Gagal membuat file backup.'))
    } finally {
      setExporting(false)
    }
  }

  const handleSelectFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setParseError(null)
    setPreview(null)
    setAckChecked(false)
    setConfirmWord('')
    setRestoreDoneMsg(null)
    try {
      const text = await file.text()
      const res = parseBackupJson(text)
      if (res.error || !res.preview) {
        setParseError(res.error ?? 'File backup tidak valid.')
      } else {
        setPreview(res.preview)
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal membaca file backup.')
    }
  }

  const canRestore = Boolean(
    preview && ackChecked && confirmWord.trim() === 'RESTORE' && !restoring,
  )

  const handleRestore = async () => {
    if (!preview || !canRestore) return
    setRestoring(true)
    setProgress(null)
    setRestoreDoneMsg(null)
    try {
      const authCheck = await verifyActiveSessionRole(['superadmin_dpp'])
      if (!authCheck.ok) {
        toast.error(authCheck.message)
        return
      }
      const summary = await restoreFullBackup(preview.payload, (p) => setProgress(p))
      await Promise.all([invalidateAndRefetch(), invalidateTiket(), invalidateYouth()])
      const msg = `Pemulihan selesai: ${summary.totalRestored.toLocaleString('id-ID')} baris berhasil disinkronkan (DPD: ${summary.restored.dpd}, Anggota: ${summary.restored.anggota}, Youth: ${summary.restored.youth_members}, Tiket: ${summary.restored.tiket_aspirasi}).`
      setRestoreDoneMsg(msg)
      setAckChecked(false)
      setConfirmWord('')
      void logAuditActivity({
        module: 'Sistem & Backup',
        action: 'Restore Full Backup JSON',
        targetLabel: fileName || 'Backup JSON HIMKI',
        details: {
          total_dipulihkan: summary.totalRestored,
          ...summary.restored,
        },
      })
      toast.success(msg)
    } catch (err) {
      toast.error(sanitizeUserError(err, 'Gagal memulihkan data backup.'))
    } finally {
      setRestoring(false)
      setProgress(null)
    }
  }

  const pct =
    progress && progress.overallTotal > 0
      ? Math.round((progress.overallDone / progress.overallTotal) * 100)
      : 0

  return (
    <div className="space-y-6">
      {/* Banner Khusus Superadmin */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-300/80 bg-amber-50/80 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div>
          <div className="font-bold">Area Khusus Superadmin IT</div>
          <p className="mt-0.5">
            Gunakan fitur ini secara berkala (misalnya setiap pekan atau sebelum migrasi besar) untuk mencadangkan seluruh data utama HIMKI dalam satu arsip JSON terstruktur, serta memulihkannya kembali dengan aman bila diperlukan.
          </p>
        </div>
      </div>

      {/* 1. Export Full Backup (JSON) */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <DatabaseBackup className="h-5 w-5 text-gold" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Export Full Backup (JSON)
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Mengunduh satu file cadangan penuh (<code>HIMKI_Full_Backup_YYYY-MM-DD_HHmm.json</code>) berisi metadata waktu ekspor serta seluruh data dari 4 tabel utama: <strong>18 DPD</strong>, <strong>Anggota HIMKI</strong>, <strong>Youth HIMKI</strong>, dan <strong>Tiket Helpdesk &amp; Aspirasi</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting || restoring}
            className="btn-primary shrink-0"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exporting ? 'Menyiapkan Backup…' : 'Unduh Full Backup (.json)'}
          </button>
        </div>

        {lastExportInfo && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{lastExportInfo}</span>
          </div>
        )}
      </div>

      {/* 2. Import / Restore Backup (JSON) */}
      <div className="card space-y-4 p-6">
        <div>
          <div className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-gold" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Import / Restore Backup (JSON)
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Unggah file <code>.json</code> hasil backup HIMKI untuk meninjau jumlah data per tabel sebelum menjalankan pemulihan aman (<em>upsert</em> berurutan dari DPD → Anggota → Youth → Tiket).
          </p>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-5 text-center transition hover:border-gold dark:border-[#1F3834]">
          <FileJson className="h-7 w-7 text-gold" />
          <span className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            {fileName || 'Pilih file cadangan .json HIMKI'}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-400">
            Klik di sini untuk memilih file HIMKI_Full_Backup_*.json dari komputer Anda
          </span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleSelectFile(e)}
            disabled={restoring}
            className="hidden"
          />
        </label>

        {parseError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {restoreDoneMsg && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{restoreDoneMsg}</span>
          </div>
        )}

        {preview && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/70">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs dark:border-[#1F3834]">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  Pratinjau Isi File Backup
                </div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                  Waktu Backup: <strong>{preview.exportedAtLabel}</strong> · Dibuat oleh:{' '}
                  <strong>{preview.exportedByLabel}</strong>
                </div>
              </div>
              <span className="badge-accent rounded-full px-3 py-1 text-xs font-bold">
                Total {preview.totalRows.toLocaleString('id-ID')} Baris
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {BACKUP_TABLES.map((table) => (
                <div
                  key={table}
                  className="rounded-lg border border-slate-200 bg-white p-3 dark:border-[#1F3834] dark:bg-[#132421]"
                >
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {BACKUP_TABLE_LABELS[table]}
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                    {preview.counts[table].toLocaleString('id-ID')}
                  </div>
                </div>
              ))}
            </div>

            {/* Konfirmasi Ganda */}
            <div className="space-y-3 rounded-xl border border-amber-300/80 bg-amber-50/70 p-4 dark:border-amber-900/70 dark:bg-amber-950/30">
              <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <p className="leading-relaxed">
                  <strong>Konfirmasi Ganda Diperlukan:</strong> Proses pemulihan akan memperbarui data yang memiliki ID sama dan menambahkan data baru tanpa menghapus data di luar file backup.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={ackChecked}
                  onChange={(e) => setAckChecked(e.target.checked)}
                  disabled={restoring}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#D4A338]"
                />
                <span>
                  Saya telah memeriksa ringkasan jumlah data di atas dan siap menjalankan pemulihan (<em>upsert</em>) ke database HIMKI.
                </span>
              </label>

              <div>
                <label
                  htmlFor="confirm-restore-word"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Ketik kata <strong className="font-mono">RESTORE</strong> untuk mengaktifkan tombol pemulihan:
                </label>
                <input
                  id="confirm-restore-word"
                  type="text"
                  autoComplete="off"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  disabled={restoring}
                  placeholder="Ketik RESTORE"
                  className="input-base max-w-xs font-mono uppercase tracking-wider"
                />
              </div>

              {restoring && progress && (
                <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-3 dark:border-[#1F3834] dark:bg-[#132421]">
                  <div className="flex justify-between text-xs font-medium">
                    <span>Memulihkan {progress.tableLabel}…</span>
                    <span>
                      {progress.overallDone.toLocaleString('id-ID')} /{' '}
                      {progress.overallTotal.toLocaleString('id-ID')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0D1917]">
                    <div
                      className="h-full rounded-full bg-[#D4A338] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => void handleRestore()}
                  disabled={!canRestore}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {restoring ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {restoring
                    ? 'Sedang Memulihkan Data…'
                    : `Jalankan Restore (${preview.totalRows.toLocaleString('id-ID')} Baris)`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
