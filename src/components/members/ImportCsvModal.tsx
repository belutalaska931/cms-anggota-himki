import { useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import { AlertCircle, CheckCircle2, Download, FileUp, Loader2 } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { formatCompanyName } from '../../lib/formatCompany'
import { downloadImportTemplateCsv, validateImportCsv } from '../../lib/importAnggota'
import type { ParsedImportRow } from '../../lib/importAnggota'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import type { Dpd } from '../../types'

const BATCH_SIZE = 100
const PREVIEW_LIMIT = 60

interface Props {
  dpds: Dpd[]
  onClose: () => void
  onImported: () => void
}

export default function ImportCsvModal({ dpds, onClose, onImported }: Props) {
  const { profile } = useAuth()
  const toast = useToast()
  const lockedDpd = profile?.role === 'admin_dpd' ? (profile?.dpd_id ?? '') : ''

  const [fileName, setFileName] = useState<string>('')
  const [headerError, setHeaderError] = useState<string | null>(null)
  const [rows, setRows] = useState<ParsedImportRow[]>([])
  const [filterView, setFilterView] = useState<'all' | 'valid' | 'error'>('all')
  const [mode, setMode] = useState<'upsert' | 'insert'>('upsert')
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  const validRows = useMemo(() => rows.filter((r) => r.payload !== null), [rows])
  const errorRows = useMemo(() => rows.filter((r) => r.errors.length > 0), [rows])

  const visibleRows = useMemo(() => {
    const src = filterView === 'valid' ? validRows : filterView === 'error' ? errorRows : rows
    return src.slice(0, PREVIEW_LIMIT)
  }, [rows, validRows, errorRows, filterView])

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setHeaderError(null)
    try {
      const text = await file.text()
      const res = validateImportCsv(text, dpds, lockedDpd)
      setHeaderError(res.headerError)
      setRows(res.rows)
      setFilterView(res.rows.some((r) => r.errors.length > 0) ? 'error' : 'all')
    } catch (err) {
      setHeaderError(err instanceof Error ? err.message : 'Gagal membaca file CSV.')
      setRows([])
    }
  }

  const handleImport = async () => {
    const payloads = validRows.map((r) => r.payload).filter((p): p is NonNullable<typeof p> => p !== null)
    if (payloads.length === 0) {
      toast.error('Tidak ada baris valid untuk diimpor.')
      return
    }
    setImporting(true)
    setProgress({ done: 0, total: payloads.length })
    let importedCount = 0
    try {
      for (let i = 0; i < payloads.length; i += BATCH_SIZE) {
        const batch = payloads.slice(i, i + BATCH_SIZE)
        const { error } =
          mode === 'upsert'
            ? await supabase.from('anggota').upsert(batch, { onConflict: 'nomor_anggota' })
            : await supabase.from('anggota').insert(batch)
        if (error) {
          throw new Error(
            `Gagal pada batch baris ${i + 1}–${Math.min(i + BATCH_SIZE, payloads.length)}: ${error.message}`,
          )
        }
        importedCount += batch.length
        setProgress({ done: importedCount, total: payloads.length })
      }
      toast.success(`${importedCount.toLocaleString('id-ID')} data anggota berhasil diimpor ke database.`)
      onImported()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengimpor data.')
      setImporting(false)
    }
  }

  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <Modal
      title="Import Massal Data Anggota (CSV)"
      onClose={importing ? () => undefined : onClose}
      wide
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => void handleImport()}
            disabled={importing || validRows.length === 0}
            className="btn-primary"
          >
            {importing && <Loader2 className="h-4 w-4 animate-spin" />}
            {importing
              ? `Mengimpor ${progress?.done ?? 0}/${progress?.total ?? 0}…`
              : `Import ${validRows.length.toLocaleString('id-ID')} Baris Valid`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Step 1: Download Template & Upload */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <div className="font-semibold text-navy dark:text-white">Langkah 1: Siapkan File CSV</div>
            <p className="mt-0.5">
              Unduh template resmi agar header cocok otomatis. Nama DPD akan dipetakan otomatis ke <code className="font-mono">dpd_id</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadImportTemplateCsv(dpds)}
            className="inline-flex items-center gap-2 rounded-lg border border-navy/20 bg-white px-3 py-2 text-xs font-semibold text-navy shadow-sm transition hover:bg-navy-50 dark:border-gold/30 dark:bg-slate-900 dark:text-gold dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Download Template CSV
          </button>
        </div>

        {/* File Picker & Mode */}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-4 text-center transition hover:border-gold dark:border-slate-700">
            <FileUp className="h-6 w-6 text-gold" />
            <span className="mt-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
              {fileName || 'Pilih file .csv dari komputer'}
            </span>
            <span className="mt-0.5 text-[11px] text-slate-400">Mendukung pemisah koma (,) atau titik koma (;) Excel</span>
            <input type="file" accept=".csv,text/csv" onChange={(e) => void handleFile(e)} disabled={importing} className="hidden" />
          </label>

          <div className="flex flex-col justify-center rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Mode Penyimpanan Database</span>
            <div className="mt-2 space-y-1.5">
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name="import-mode"
                  checked={mode === 'upsert'}
                  onChange={() => setMode('upsert')}
                  disabled={importing}
                  className="mt-0.5 accent-gold"
                />
                <span>
                  <strong>Upsert (Disarankan)</strong> — Perbarui jika <code className="font-mono">nomor_anggota</code> sudah ada, atau tambah baru.
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name="import-mode"
                  checked={mode === 'insert'}
                  onChange={() => setMode('insert')}
                  disabled={importing}
                  className="mt-0.5 accent-gold"
                />
                <span>
                  <strong>Insert Baru</strong> — Hanya masukkan data baru (gagal jika ada nomor anggota duplikat).
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Header Error */}
        {headerError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{headerError}</span>
          </div>
        )}

        {/* Progress Bar */}
        {importing && progress && (
          <div className="space-y-1.5 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <div className="flex justify-between text-xs font-medium">
              <span>Mengunggah batch ke Supabase…</span>
              <span>
                {progress.done.toLocaleString('id-ID')} / {progress.total.toLocaleString('id-ID')} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-full rounded-full bg-gold transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        {/* Validation Summary & Preview Table */}
        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setFilterView('all')}
                  className={`rounded-full px-3 py-1 font-semibold transition ${
                    filterView === 'all'
                      ? 'bg-navy text-white dark:bg-gold dark:text-navy-900'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Semua ({rows.length.toLocaleString('id-ID')})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterView('valid')}
                  className={`rounded-full px-3 py-1 font-semibold transition ${
                    filterView === 'valid'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  }`}
                >
                  Valid ({validRows.length.toLocaleString('id-ID')})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterView('error')}
                  className={`rounded-full px-3 py-1 font-semibold transition ${
                    filterView === 'error'
                      ? 'bg-red-600 text-white'
                      : 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                  }`}
                >
                  Error ({errorRows.length.toLocaleString('id-ID')})
                </button>
              </div>
              {rows.length > PREVIEW_LIMIT && (
                <span className="text-[11px] text-slate-400">
                  Menampilkan {PREVIEW_LIMIT} baris pertama pada pratinjau
                </span>
              )}
            </div>

            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Baris</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">No. Anggota</th>
                    <th className="px-3 py-2">Perusahaan</th>
                    <th className="px-3 py-2">DPD Terpetakan</th>
                    <th className="px-3 py-2">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleRows.map((r) => (
                    <tr key={r.rowNumber} className={r.errors.length > 0 ? 'bg-red-50/50 dark:bg-red-950/20' : ''}>
                      <td className="px-3 py-2 font-mono text-slate-500">#{r.rowNumber}</td>
                      <td className="px-3 py-2">
                        {r.payload ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                            <AlertCircle className="h-3.5 w-3.5" /> Error
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono">{r.raw.nomor_anggota || '-'}</td>
                      <td className="px-3 py-2 font-medium">
                        {r.payload
                          ? formatCompanyName(r.payload.nama_perusahaan, r.payload.badan_usaha)
                          : r.raw.nama_perusahaan || '-'}
                      </td>
                      <td className="px-3 py-2">{r.dpdName}</td>
                      <td className="px-3 py-2 text-red-600 dark:text-red-400">
                        {r.errors.length > 0 ? r.errors.join('; ') : 'Siap impor'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
