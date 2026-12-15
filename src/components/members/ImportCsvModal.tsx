import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Download, FileUp, Loader2, RefreshCw } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { formatCompanyName } from '../../lib/formatCompany'
import { downloadImportTemplateCsv, validateImportCsv } from '../../lib/importAnggota'
import type { ParsedImportRow } from '../../lib/importAnggota'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { sanitizeUserError, verifyActiveSessionRole } from '../../utils/security'
import type { Dpd } from '../../types'

const BATCH_SIZE = 100
const CHECK_CHUNK_SIZE = 200
const PREVIEW_LIMIT = 60

type ImportMode = 'upsert' | 'replace_dpd'

interface Props {
  dpds: Dpd[]
  onClose: () => void
  onImported: () => void
}

export default function ImportCsvModal({ dpds, onClose, onImported }: Props) {
  const { profile } = useAuth()
  const toast = useToast()
  const canReplaceDpd = profile?.role === 'superadmin_dpp'
  const lockedDpd = profile?.role === 'admin_dpd' ? (profile?.dpd_id ?? '') : ''

  const [mode, setMode] = useState<ImportMode>('upsert')
  const [targetDpdId, setTargetDpdId] = useState('')
  const [confirmPhrase, setConfirmPhrase] = useState('')

  const [fileName, setFileName] = useState<string>('')
  const [rawCsvText, setRawCsvText] = useState<string | null>(null)
  const [headerError, setHeaderError] = useState<string | null>(null)
  const [rows, setRows] = useState<ParsedImportRow[]>([])
  const [existingNumbers, setExistingNumbers] = useState<Set<string>>(() => new Set())
  const [checkingExisting, setCheckingExisting] = useState(false)
  const [filterView, setFilterView] = useState<'all' | 'new' | 'update' | 'error'>('all')
  const [importing, setImporting] = useState(false)
  const [progressLabel, setProgressLabel] = useState('')
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  const targetDpdName = useMemo(
    () => dpds.find((d) => d.id === targetDpdId)?.name ?? '',
    [dpds, targetDpdId],
  )

  const checkExistingInDb = useCallback(async (parsed: ParsedImportRow[]) => {
    const numbers = Array.from(
      new Set(
        parsed
          .map((r) => r.payload?.nomor_anggota)
          .filter((n): n is string => Boolean(n)),
      ),
    )
    if (numbers.length === 0) {
      setExistingNumbers(new Set())
      return
    }
    setCheckingExisting(true)
    const found = new Set<string>()
    try {
      for (let i = 0; i < numbers.length; i += CHECK_CHUNK_SIZE) {
        const chunk = numbers.slice(i, i + CHECK_CHUNK_SIZE)
        const { data, error } = await supabase
          .from('anggota')
          .select('nomor_anggota')
          .in('nomor_anggota', chunk)
        if (error) break
        for (const row of data ?? []) {
          const num = (row as { nomor_anggota?: string }).nomor_anggota
          if (num) found.add(num.toLowerCase())
        }
      }
      setExistingNumbers(found)
    } finally {
      setCheckingExisting(false)
    }
  }, [])

  // Validasi ulang otomatis bila user mengganti mode atau mengganti DPD tujuan setelah upload CSV
  useEffect(() => {
    if (!rawCsvText) return
    const override = mode === 'replace_dpd' ? targetDpdId || '__missing__' : undefined
    const res = validateImportCsv(
      rawCsvText,
      dpds,
      lockedDpd,
      override === '__missing__' ? '__missing__' : override,
    )
    setHeaderError(res.headerError)
    setRows(res.rows)
    if (!res.headerError && res.rows.length > 0 && mode === 'upsert') {
      void checkExistingInDb(res.rows)
    } else {
      setExistingNumbers(new Set())
    }
  }, [rawCsvText, mode, targetDpdId, dpds, lockedDpd, checkExistingInDb])

  const validRows = useMemo(() => rows.filter((r) => r.payload !== null), [rows])
  const errorRows = useMemo(() => rows.filter((r) => r.errors.length > 0), [rows])
  const newRows = useMemo(
    () => validRows.filter((r) => !existingNumbers.has((r.payload?.nomor_anggota ?? '').toLowerCase())),
    [validRows, existingNumbers],
  )
  const updateRows = useMemo(
    () => validRows.filter((r) => existingNumbers.has((r.payload?.nomor_anggota ?? '').toLowerCase())),
    [validRows, existingNumbers],
  )

  const visibleRows = useMemo(() => {
    const src =
      filterView === 'new'
        ? newRows
        : filterView === 'update'
          ? updateRows
          : filterView === 'error'
            ? errorRows
            : rows
    return src.slice(0, PREVIEW_LIMIT)
  }, [rows, newRows, updateRows, errorRows, filterView])

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setHeaderError(null)
    setFilterView('all')
    try {
      const text = await file.text()
      setRawCsvText(text)
    } catch (err) {
      setHeaderError(err instanceof Error ? err.message : 'Gagal membaca file CSV.')
      setRawCsvText(null)
      setRows([])
    }
  }

  const isReplaceConfirmed =
    mode !== 'replace_dpd' || (Boolean(targetDpdId) && confirmPhrase.trim() === 'GANTI DATA')

  const handleImport = async () => {
    const payloads = validRows
      .map((r) => r.payload)
      .filter((p): p is NonNullable<typeof p> => p !== null)

    if (payloads.length === 0) {
      toast.error('Tidak ada baris valid untuk diimpor.')
      return
    }
    if (mode === 'replace_dpd') {
      if (profile?.role !== 'superadmin_dpp') {
        toast.error('Akses ditolak. Mode Reset & Ganti Total DPD hanya dapat dieksekusi oleh Superadmin IT.')
        return
      }
      if (!targetDpdId) {
        toast.error('Pilih wilayah DPD yang akan diganti datanya.')
        return
      }
      if (confirmPhrase.trim() !== 'GANTI DATA') {
        toast.error('Ketik kata konfirmasi GANTI DATA terlebih dahulu.')
        return
      }
    }

    setImporting(true)
    setProgress({ done: 0, total: payloads.length })
    let importedCount = 0

    try {
      if (mode === 'replace_dpd') {
        const authCheck = await verifyActiveSessionRole(['superadmin_dpp'])
        if (!authCheck.ok) {
          throw new Error(authCheck.message)
        }
        // Langkah 1: Hapus seluruh data anggota lama pada DPD terpilih
        setProgressLabel(`Menghapus data lama pada ${targetDpdName}…`)
        const { error: deleteErr } = await supabase
          .from('anggota')
          .delete()
          .eq('dpd_id', targetDpdId)
        if (deleteErr) {
          throw new Error(
            `Gagal menghapus data lama DPD ${targetDpdName}: ${sanitizeUserError(deleteErr)}`,
          )
        }

        // Langkah 2: Masukkan seluruh data baru yang dipetakan ke targetDpdId
        setProgressLabel(`Mengunggah data baru untuk ${targetDpdName}…`)
        for (let i = 0; i < payloads.length; i += BATCH_SIZE) {
          const batch = payloads.slice(i, i + BATCH_SIZE).map((p) => ({
            ...p,
            dpd_id: targetDpdId,
          }))
          const { error: insertErr } = await supabase.from('anggota').insert(batch)
          if (insertErr) {
            throw new Error(
              `Gagal pada batch baris ${i + 1}–${Math.min(i + BATCH_SIZE, payloads.length)}: ${insertErr.message}`,
            )
          }
          importedCount += batch.length
          setProgress({ done: importedCount, total: payloads.length })
        }

        toast.success(
          `Data ${targetDpdName} berhasil direset dan diganti dengan ${importedCount.toLocaleString('id-ID')} anggota baru.`,
        )
        onImported()
        return
      }

      // Mode 1: Upsert (Tambah & Perbarui Otomatis)
      setProgressLabel('Menyimpan batch ke Supabase (Upsert)…')
      for (let i = 0; i < payloads.length; i += BATCH_SIZE) {
        const batch = payloads.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
          .from('anggota')
          .upsert(batch, { onConflict: 'nomor_anggota' })
        if (error) {
          throw new Error(
            `Gagal pada batch baris ${i + 1}–${Math.min(i + BATCH_SIZE, payloads.length)}: ${error.message}`,
          )
        }
        importedCount += batch.length
        setProgress({ done: importedCount, total: payloads.length })
      }

      const summary =
        updateRows.length > 0
          ? `${newRows.length.toLocaleString('id-ID')} data baru & ${updateRows.length.toLocaleString('id-ID')} data diperbarui.`
          : `${importedCount.toLocaleString('id-ID')} data anggota berhasil diimpor ke database.`
      toast.success(summary)
      onImported()
    } catch (err) {
      toast.error(sanitizeUserError(err, 'Terjadi kesalahan saat mengimpor data.'))
      setImporting(false)
    }
  }

  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <Modal
      title="Import & Edit Massal via CSV"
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
            disabled={importing || checkingExisting || validRows.length === 0 || !isReplaceConfirmed}
            className={
              mode === 'replace_dpd'
                ? 'inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50'
                : 'btn-primary'
            }
          >
            {importing && <Loader2 className="h-4 w-4 animate-spin" />}
            {importing
              ? `Memproses ${progress?.done ?? 0}/${progress?.total ?? 0}…`
              : mode === 'replace_dpd'
                ? `Reset & Ganti Total (${validRows.length.toLocaleString('id-ID')} Baris)`
                : `Simpan ${validRows.length.toLocaleString('id-ID')} Baris (Upsert)`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Pilihan Mode Import (Khusus Superadmin IT) */}
        {canReplaceDpd && (
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pilih Mode Import
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                  mode === 'upsert'
                    ? 'border-[#0D6E62] bg-teal-50/60 dark:border-[#2DD4BF] dark:bg-teal-500/10'
                    : 'border-slate-200 bg-white dark:border-[#1F3834] dark:bg-[#0D1917]/60'
                }`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  checked={mode === 'upsert'}
                  onChange={() => {
                    setMode('upsert')
                    setConfirmPhrase('')
                  }}
                  disabled={importing}
                  className="mt-0.5 accent-[#0D6E62]"
                />
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    Mode 1: Tambah &amp; Perbarui (Upsert)
                  </div>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                    Menambah data baru dan memperbarui data lama secara otomatis jika <code className="font-mono">nomor_anggota</code> sudah terdaftar.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                  mode === 'replace_dpd'
                    ? 'border-red-500 bg-red-50/70 dark:border-red-500/60 dark:bg-red-950/30'
                    : 'border-slate-200 bg-white dark:border-[#1F3834] dark:bg-[#0D1917]/60'
                }`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  checked={mode === 'replace_dpd'}
                  onChange={() => {
                    setMode('replace_dpd')
                    setConfirmPhrase('')
                    setFilterView('all')
                  }}
                  disabled={importing}
                  className="mt-0.5 accent-red-600"
                />
                <div>
                  <div className="font-bold text-red-700 dark:text-red-300">
                    Mode 2: Reset &amp; Ganti Total Satu DPD
                  </div>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                    Hapus seluruh data lama pada 1 wilayah DPD terpilih lalu gantikan sepenuhnya dengan isi CSV.
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* Konfigurasi & Peringatan Khusus Mode 2 (Wipe & Replace) */}
        {canReplaceDpd && mode === 'replace_dpd' && (
          <div className="space-y-3 rounded-xl border border-red-300 bg-red-50/80 p-4 dark:border-red-900/70 dark:bg-red-950/30">
            <div>
              <label htmlFor="replace-target-dpd" className="mb-1.5 block text-xs font-bold text-red-900 dark:text-red-200">
                Pilih Wilayah DPD yang Akan Diganti Datanya *
              </label>
              <select
                id="replace-target-dpd"
                value={targetDpdId}
                onChange={(e) => {
                  setTargetDpdId(e.target.value)
                  setConfirmPhrase('')
                }}
                disabled={importing}
                className="input-base border-red-300 dark:border-red-900"
              >
                <option value="">-- Pilih Wilayah DPD --</option>
                {dpds.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-amber-400" />
              <p className="leading-relaxed">
                <strong>PERINGATAN PERMANEN:</strong> Seluruh data anggota lama pada{' '}
                <strong>{targetDpdName || '(wilayah DPD terpilih)'}</strong> akan <strong>dihapus permanen</strong>{' '}
                dan digantikan oleh seluruh baris valid dari file CSV yang diunggah. Seluruh baris CSV otomatis dipetakan ke DPD tersebut.
              </p>
            </div>

            <div>
              <label htmlFor="confirm-replace-phrase" className="mb-1 block text-xs font-medium text-red-900 dark:text-red-200">
                Ketik kata <strong className="font-mono">GANTI DATA</strong> untuk mengaktifkan tombol eksekusi:
              </label>
              <input
                id="confirm-replace-phrase"
                type="text"
                autoComplete="off"
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                disabled={importing}
                placeholder="Ketik GANTI DATA"
                className="input-base border-red-300 font-mono uppercase tracking-wider dark:border-red-900"
              />
            </div>
          </div>
        )}

        {/* Download Template & File Picker */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <div className="font-semibold text-[#08473F] dark:text-[#2DD4BF]">Siapkan File CSV</div>
            <p className="mt-0.5">
              Unduh template resmi agar header cocok otomatis (mendukung koma `,` dan titik koma `;` Excel).
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadImportTemplateCsv(dpds)}
            className="inline-flex items-center gap-2 rounded-lg border border-navy/20 bg-white px-3 py-2 text-xs font-semibold text-navy shadow-sm transition hover:bg-navy-50 dark:border-gold/30 dark:bg-[#132421] dark:text-gold dark:hover:bg-[#1F3834]"
          >
            <Download className="h-4 w-4" />
            Download Template CSV
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-5 text-center transition hover:border-gold dark:border-[#1F3834]">
          <FileUp className="h-6 w-6 text-gold" />
          <span className="mt-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            {fileName || 'Pilih file .csv dari komputer'}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-400">
            Klik di sini untuk memilih file CSV data anggota HIMKI
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleFile(e)}
            disabled={importing}
            className="hidden"
          />
        </label>

        {/* Header Error */}
        {headerError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{headerError}</span>
          </div>
        )}

        {/* Checking existing rows */}
        {checkingExisting && mode === 'upsert' && (
          <div className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-[#2DD4BF]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Memeriksa nomor anggota yang sudah terdaftar di database…
          </div>
        )}

        {/* Progress Bar */}
        {importing && progress && (
          <div className="space-y-1.5 rounded-xl border border-slate-200 p-3 dark:border-[#1F3834]">
            <div className="flex justify-between text-xs font-medium">
              <span>{progressLabel || 'Memproses…'}</span>
              <span>
                {progress.done.toLocaleString('id-ID')} / {progress.total.toLocaleString('id-ID')} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0D1917]">
              <div className="h-full rounded-full bg-[#D4A338] transition-all duration-300" style={{ width: `${pct}%` }} />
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
                      ? 'bg-[#0D6E62] text-white dark:bg-[#D4A338] dark:text-[#08473F]'
                      : 'bg-slate-100 text-slate-600 dark:bg-[#0D1917] dark:text-slate-300'
                  }`}
                >
                  Semua ({rows.length.toLocaleString('id-ID')})
                </button>
                {mode === 'upsert' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setFilterView('new')}
                      className={`rounded-full px-3 py-1 font-semibold transition ${
                        filterView === 'new'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      }`}
                    >
                      Data Baru ({newRows.length.toLocaleString('id-ID')})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterView('update')}
                      className={`rounded-full px-3 py-1 font-semibold transition ${
                        filterView === 'update'
                          ? 'bg-amber-500 text-white'
                          : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                      }`}
                    >
                      Update Data Lama ({updateRows.length.toLocaleString('id-ID')})
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFilterView('new')}
                    className={`rounded-full px-3 py-1 font-semibold transition ${
                      filterView === 'new'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    }`}
                  >
                    Siap Penggantian ({validRows.length.toLocaleString('id-ID')})
                  </button>
                )}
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
                    <th className="px-3 py-2">No. Anggota</th>
                    <th className="px-3 py-2">Perusahaan</th>
                    <th className="px-3 py-2">DPD Terpetakan</th>
                    <th className="px-3 py-2">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1F3834]">
                  {visibleRows.map((r) => {
                    const isExisting =
                      mode === 'upsert' &&
                      Boolean(r.payload && existingNumbers.has(r.payload.nomor_anggota.toLowerCase()))
                    return (
                      <tr key={r.rowNumber} className={r.errors.length > 0 ? 'bg-red-50/50 dark:bg-red-950/20' : ''}>
                        <td className="px-3 py-2 font-mono text-slate-500">#{r.rowNumber}</td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {r.payload ? (
                            mode === 'replace_dpd' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                                <RefreshCw className="h-3 w-3" /> Ganti DPD
                              </span>
                            ) : isExisting ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                                <RefreshCw className="h-3 w-3" /> Update Data Lama
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" /> Data Baru
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-500/20 dark:text-red-300">
                              <AlertCircle className="h-3 w-3" /> Error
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
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                          {r.errors.length > 0 ? (
                            <span className="text-red-600 dark:text-red-400">{r.errors.join('; ')}</span>
                          ) : mode === 'replace_dpd' ? (
                            `Akan mengganti data pada ${targetDpdName}`
                          ) : isExisting ? (
                            'Akan memperbarui data yang sudah ada'
                          ) : (
                            'Siap ditambahkan'
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
