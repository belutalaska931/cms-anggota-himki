import { useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import { AlertCircle, CheckCircle2, Download, FileUp, Loader2 } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { downloadYouthTemplateCsv, validateYouthImportCsv } from '../../lib/youthCsv'
import type { ParsedYouthImportRow } from '../../lib/youthCsv'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { logAuditActivity } from '../../utils/auditLogger'
import type { Dpd } from '../../types'

const BATCH_SIZE = 100
const PREVIEW_LIMIT = 60

interface Props {
  dpds: Dpd[]
  onClose: () => void
  onImported: () => void
}

export default function YouthImportCsvModal({ dpds, onClose, onImported }: Props) {
  const { profile } = useAuth()
  const toast = useToast()
  const lockedDpd = profile?.role === 'admin_dpd' ? (profile?.dpd_id ?? '') : ''

  const [fileName, setFileName] = useState('')
  const [headerError, setHeaderError] = useState<string | null>(null)
  const [rows, setRows] = useState<ParsedYouthImportRow[]>([])
  const [filterView, setFilterView] = useState<'all' | 'valid' | 'error'>('all')
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  const validRows = useMemo(() => rows.filter((r) => r.payload !== null), [rows])
  const errorRows = useMemo(() => rows.filter((r) => r.errors.length > 0), [rows])

  const visibleRows = useMemo(() => {
    const src =
      filterView === 'valid' ? validRows : filterView === 'error' ? errorRows : rows
    return src.slice(0, PREVIEW_LIMIT)
  }, [rows, validRows, errorRows, filterView])

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setHeaderError(null)
    setFilterView('all')
    try {
      const text = await file.text()
      const res = validateYouthImportCsv(text, dpds, lockedDpd)
      setHeaderError(res.headerError)
      setRows(res.rows)
    } catch (err) {
      setHeaderError(err instanceof Error ? err.message : 'Gagal membaca file CSV.')
      setRows([])
    }
  }

  const handleImport = async () => {
    const payloads = validRows
      .map((r) => r.payload)
      .filter((p): p is NonNullable<typeof p> => p !== null)

    if (payloads.length === 0) {
      toast.error('Tidak ada baris valid untuk diimpor.')
      return
    }

    setImporting(true)
    setProgress({ done: 0, total: payloads.length })
    let importedCount = 0

    try {
      for (let i = 0; i < payloads.length; i += BATCH_SIZE) {
        const batch = payloads.slice(i, i + BATCH_SIZE).map((p) => ({
          ...p,
          dpd_id: lockedDpd || p.dpd_id,
        }))
        const { error } = await supabase.from('youth_members').insert(batch)
        if (error) {
          throw new Error(
            `Gagal pada batch baris ${i + 1}–${Math.min(i + BATCH_SIZE, payloads.length)}: ${error.message}`,
          )
        }
        importedCount += batch.length
        setProgress({ done: importedCount, total: payloads.length })
      }

      toast.success(
        `${importedCount.toLocaleString('id-ID')} anggota Youth HIMKI berhasil diimpor.`,
      )
      void logAuditActivity({
        module: 'Youth HIMKI',
        action: 'Import CSV Anggota Youth',
        targetLabel: `${importedCount} Anggota Youth (${fileName || 'CSV'})`,
        details: {
          nama_file: fileName || '-',
          jumlah_diimpor: importedCount,
        },
      })
      onImported()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengimpor CSV Youth.')
      setImporting(false)
    }
  }

  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <Modal
      title="Import Massal Anggota Youth HIMKI (CSV)"
      onClose={importing ? () => undefined : onClose}
      wide
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#1F3834]"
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
              ? `Mengunggah ${progress?.done ?? 0}/${progress?.total ?? 0}…`
              : `Import ${validRows.length.toLocaleString('id-ID')} Anggota Youth`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <div className="font-semibold text-[#08473F] dark:text-[#2DD4BF]">
              Siapkan File CSV Youth HIMKI
            </div>
            <p className="mt-0.5 leading-relaxed">
              Gunakan kolom:{' '}
              <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-[#132421] dark:text-slate-200">
                nama_lengkap,dpd,nama_usaha,kategori_peran,no_whatsapp,instagram,keterangan
              </code>
              . Mendukung pemisah koma (<code>,</code>) maupun titik koma (<code>;</code>) dari Excel.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadYouthTemplateCsv(dpds, lockedDpd || undefined)}
            className="inline-flex items-center gap-2 rounded-lg border border-navy/20 bg-white px-3 py-2 text-xs font-semibold text-navy shadow-sm transition hover:bg-navy-50 dark:border-gold/30 dark:bg-[#132421] dark:text-gold dark:hover:bg-[#1F3834]"
          >
            <Download className="h-4 w-4" />
            Unduh Template CSV
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-5 text-center transition hover:border-gold dark:border-[#1F3834]">
          <FileUp className="h-6 w-6 text-gold" />
          <span className="mt-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            {fileName || 'Pilih file .csv data Youth HIMKI'}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-400">
            {lockedDpd
              ? 'Admin DPD: baris otomatis tervalidasi untuk wilayah DPD Anda.'
              : 'Klik untuk memilih file CSV dan lihat pratinjau validasi sebelum disimpan.'}
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleFile(e)}
            disabled={importing}
            className="hidden"
          />
        </label>

        {headerError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{headerError}</span>
          </div>
        )}

        {importing && progress && (
          <div className="space-y-1.5 rounded-xl border border-slate-200 p-3 dark:border-[#1F3834]">
            <div className="flex justify-between text-xs font-medium">
              <span>Mengunggah data Youth ke Supabase…</span>
              <span>
                {progress.done.toLocaleString('id-ID')} / {progress.total.toLocaleString('id-ID')} ({pct}%)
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

        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setFilterView('all')}
                  className={`rounded-full px-3 py-1 font-semibold transition ${
                    filterView === 'all'
                      ? 'bg-[#0D6E62] text-white dark:bg-[#D4A338] dark:text-[#08473F]'
                      : 'bg-slate-100 text-slate-600 dark:bg-[#0D1917] dark:text-slate-300'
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
                  Siap Import ({validRows.length.toLocaleString('id-ID')})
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

            <div className="max-h-64 overflow-auto rounded-xl border border-slate-200 dark:border-[#1F3834]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-[#0D1917] dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Baris</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Nama Lengkap</th>
                    <th className="px-3 py-2">Perusahaan / Usaha</th>
                    <th className="px-3 py-2">DPD Terpetakan</th>
                    <th className="px-3 py-2">Kategori Peran</th>
                    <th className="px-3 py-2">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1F3834]">
                  {visibleRows.map((r) => (
                    <tr
                      key={r.rowNumber}
                      className={r.errors.length > 0 ? 'bg-red-50/50 dark:bg-red-950/20' : ''}
                    >
                      <td className="px-3 py-2 font-mono text-slate-500">#{r.rowNumber}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {r.payload ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-500/20 dark:text-red-300">
                            <AlertCircle className="h-3 w-3" /> Error
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-medium">{r.raw.nama_lengkap || '-'}</td>
                      <td className="px-3 py-2">{r.payload?.nama_usaha ?? (r.raw.nama_usaha || '-')}</td>
                      <td className="px-3 py-2">{r.dpdName}</td>
                      <td className="px-3 py-2">{r.payload?.kategori_peran ?? (r.raw.kategori_peran || '-')}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                        {r.errors.length > 0 ? (
                          <span className="text-red-600 dark:text-red-400">{r.errors.join('; ')}</span>
                        ) : (
                          'Siap ditambahkan'
                        )}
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
