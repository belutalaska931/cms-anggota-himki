import { useMemo, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  FileUp,
  Info,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Store,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { formatIdDate, parseDateOnly } from '../../lib/kta'
import { useToast } from '../../context/ToastContext'
import {
  calculateDpdHealthScore,
  getMusdaStatus,
  normalizeAsetShowroom,
  normalizeProgramDaerah,
} from '../../utils/dpdGovernance'
import {
  compressPdfFile,
  formatPdfBytes,
  PDF_MAX_INPUT_BYTES,
} from '../../utils/pdfCompressor'
import type { CompressPdfResult } from '../../utils/pdfCompressor'
import { openAuthenticatedStoragePdf } from '../../utils/securePdfManager'
import { logAuditActivity } from '../../utils/auditLogger'
import type { DpdAsetShowroom, DpdGovernance, DpdProgramDaerah, ProgramDaerahStatus } from '../../types'

type ModalTab = 'profil' | 'aset' | 'program'

const OWNERSHIP_PRESETS = [
  'Milik DPD',
  'Kerjasama Pemda',
  'Kemitraan Swasta',
  'Sewa / Bersama',
  'Hibah / Sentra IKM',
  'Lainnya',
] as const

interface Props {
  dpd: DpdGovernance
  canEdit: boolean
  avgMemberCompleteness: number
  totalMembers: number
  activeMembers: number
  onClose: () => void
  onSaved: (updated: DpdGovernance) => void
}

function MusdaPreviewBadge({ masaBakti }: { masaBakti: string }) {
  const info = getMusdaStatus(masaBakti || null)
  const styles = {
    red: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
    yellow: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
    gray: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-400',
  }[info.level]

  const endDate = parseDateOnly(masaBakti)

  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${styles}`}>
      <div className="flex items-center gap-2 font-semibold">
        {info.level === 'red' || info.level === 'yellow' ? (
          <AlertTriangle className="h-4 w-4 shrink-0" />
        ) : info.level === 'green' ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        ) : (
          <CalendarClock className="h-4 w-4 shrink-0" />
        )}
        <span>Status Musda: {info.label}</span>
      </div>
      <div className="font-medium">
        {endDate ? `${formatIdDate(endDate)} · ${info.countdownText}` : info.countdownText}
      </div>
    </div>
  )
}

export default function DpdDetailModal({
  dpd,
  canEdit,
  avgMemberCompleteness,
  totalMembers,
  activeMembers,
  onClose,
  onSaved,
}: Props) {
  const toast = useToast()
  const [activeTab, setActiveTab] = useState<ModalTab>('profil')
  const [busy, setBusy] = useState(false)

  // Bagian 1: Profil & SK Kepengurusan
  const [ketuaDpd, setKetuaDpd] = useState(dpd.ketua_dpd ?? '')
  const [sekretarisDpd, setSekretarisDpd] = useState(dpd.sekretaris_dpd ?? '')
  const [alamatSekretariat, setAlamatSekretariat] = useState(dpd.alamat_sekretariat ?? '')
  const [emailSekretariat, setEmailSekretariat] = useState(dpd.email_sekretariat ?? '')
  const [teleponSekretariat, setTeleponSekretariat] = useState(dpd.telepon_sekretariat ?? '')
  const [nomorSk, setNomorSk] = useState(dpd.nomor_sk ?? '')
  const [tanggalSk, setTanggalSk] = useState(dpd.tanggal_sk?.slice(0, 10) ?? '')
  const [masaBaktiSelesai, setMasaBaktiSelesai] = useState(dpd.masa_bakti_selesai?.slice(0, 10) ?? '')

  // Lampiran PDF SK DPP (bucket privat 'sk-dpd' dengan kompresi otomatis client-side & Authenticated Blob Delivery)
  const initialSkPath = dpd.file_sk_url ?? dpd.dokumen_sk_url ?? null
  const [existingSkPath, setExistingSkPath] = useState<string | null>(initialSkPath)
  const [removeExistingSk, setRemoveExistingSk] = useState(false)
  const [skCompressed, setSkCompressed] = useState<CompressPdfResult | null>(null)
  const [compressingPdf, setCompressingPdf] = useState(false)
  const [compressProgress, setCompressProgress] = useState<{ page: number; total: number } | null>(null)
  const [openingSk, setOpeningSk] = useState(false)

  // Bagian 2: Aset & Showroom Bersama
  const [asetList, setAsetList] = useState<DpdAsetShowroom[]>(() => normalizeAsetShowroom(dpd.aset_showroom))
  const [newAsetNama, setNewAsetNama] = useState('')
  const [newAsetLokasi, setNewAsetLokasi] = useState('')
  const [newAsetStatus, setNewAsetStatus] = useState<string>('Milik DPD')
  const [newAsetKet, setNewAsetKet] = useState('')

  // Bagian 3: Agenda Pembinaan & Program Daerah
  const [programList, setProgramList] = useState<DpdProgramDaerah[]>(() => normalizeProgramDaerah(dpd.program_daerah))
  const [newProgNama, setNewProgNama] = useState('')
  const [newProgPeriode, setNewProgPeriode] = useState('')
  const [newProgPeserta, setNewProgPeserta] = useState('')
  const [newProgStatus, setNewProgStatus] = useState<ProgramDaerahStatus>('Terlaksana')

  const draftDpd = useMemo<DpdGovernance>(
    () => ({
      ...dpd,
      ketua_dpd: ketuaDpd.trim() || null,
      sekretaris_dpd: sekretarisDpd.trim() || null,
      alamat_sekretariat: alamatSekretariat.trim() || null,
      email_sekretariat: emailSekretariat.trim() || null,
      telepon_sekretariat: teleponSekretariat.trim() || null,
      nomor_sk: nomorSk.trim() || null,
      tanggal_sk: tanggalSk || null,
      masa_bakti_selesai: masaBaktiSelesai || null,
      aset_showroom: asetList,
      program_daerah: programList,
    }),
    [
      dpd,
      ketuaDpd,
      sekretarisDpd,
      alamatSekretariat,
      emailSekretariat,
      teleponSekretariat,
      nomorSk,
      tanggalSk,
      masaBaktiSelesai,
      asetList,
      programList,
    ],
  )

  const liveHealth = useMemo(
    () => calculateDpdHealthScore(draftDpd, avgMemberCompleteness, totalMembers, activeMembers),
    [draftDpd, avgMemberCompleteness, totalMembers, activeMembers],
  )

  const addAset = () => {
    const nama = newAsetNama.trim()
    if (!nama) {
      toast.error('Masukkan nama aset atau showroom terlebih dahulu.')
      return
    }
    setAsetList((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        nama,
        lokasi: newAsetLokasi.trim(),
        status_kepemilikan: newAsetStatus.trim() || 'Milik DPD',
        keterangan: newAsetKet.trim(),
      },
    ])
    setNewAsetNama('')
    setNewAsetLokasi('')
    setNewAsetKet('')
  }

  const removeAset = (id: string) => {
    setAsetList((prev) => prev.filter((item) => item.id !== id))
  }

  const addProgram = () => {
    const nama = newProgNama.trim()
    if (!nama) {
      toast.error('Masukkan nama kegiatan/program daerah terlebih dahulu.')
      return
    }
    const peserta = Number(newProgPeserta.replace(/\D/g, '')) || 0
    setProgramList((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        nama_kegiatan: nama,
        periode: newProgPeriode.trim() || '-',
        jumlah_peserta: peserta,
        status: newProgStatus,
      },
    ])
    setNewProgNama('')
    setNewProgPeriode('')
    setNewProgPeserta('')
  }

  const removeProgram = (id: string) => {
    setProgramList((prev) => prev.filter((item) => item.id !== id))
  }

  const handleSelectSkPdf = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null
    e.target.value = ''
    if (!picked) return

    const isPdf =
      picked.type === 'application/pdf' || picked.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      toast.error('Dokumen SK DPP harus berupa file PDF (.pdf).')
      return
    }
    if (picked.size > PDF_MAX_INPUT_BYTES) {
      toast.error('Ukuran file PDF melebihi batas maksimal 15 MB.')
      return
    }

    setCompressingPdf(true)
    setCompressProgress(null)
    try {
      const result = await compressPdfFile(picked, {
        onProgress: (page, total) => setCompressProgress({ page, total }),
      })
      setSkCompressed(result)
      setRemoveExistingSk(false)
    } catch (err) {
      toast.error(
        `Gagal memproses file PDF: ${err instanceof Error ? err.message : 'File PDF tidak dapat dibaca.'}`,
      )
    } finally {
      setCompressingPdf(false)
      setCompressProgress(null)
    }
  }

  const handleOpenExistingSk = async () => {
    if (!existingSkPath) return
    setOpeningSk(true)
    try {
      await openAuthenticatedStoragePdf('sk-dpd', existingSkPath)
      void logAuditActivity({
        module: 'Tata Kelola DPD',
        action: 'Akses / Lihat Dokumen SK DPP',
        targetId: dpd.id,
        targetLabel: dpd.name,
        details: {
          nomor_sk: nomorSk.trim() || dpd.nomor_sk || '-',
          storage_path: existingSkPath,
        },
      })
    } catch (err) {
      toast.error(`Gagal membuka dokumen SK: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
    } finally {
      setOpeningSk(false)
    }
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!canEdit || compressingPdf) return

    if (emailSekretariat.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailSekretariat.trim())) {
      setActiveTab('profil')
      toast.error('Format email sekretariat tidak valid.')
      return
    }
    if (tanggalSk && masaBaktiSelesai && masaBaktiSelesai < tanggalSk) {
      setActiveTab('profil')
      toast.error('Tanggal berakhir masa bakti harus setelah tanggal SK.')
      return
    }

    setBusy(true)
    let newlyUploadedPath: string | null = null
    try {
      let nextSkPath: string | null = removeExistingSk ? null : existingSkPath
      const skChanged = Boolean(skCompressed) || (removeExistingSk && Boolean(existingSkPath))

      if (skCompressed) {
        const cleanSlug = (skCompressed.file.name.replace(/\.pdf$/i, '') || 'sk-dpp')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 48)
        const targetPath = `${dpd.id}/sk-${Date.now()}-${cleanSlug || 'dokumen'}.pdf`
        const { error: uploadErr } = await supabase.storage
          .from('sk-dpd')
          .upload(targetPath, skCompressed.file, {
            contentType: 'application/pdf',
            upsert: false,
          })
        if (uploadErr) {
          throw new Error(
            `Gagal mengunggah PDF SK ke bucket "sk-dpd": ${uploadErr.message}`,
          )
        }
        newlyUploadedPath = targetPath
        nextSkPath = targetPath
      }

      const basePayload = {
        ketua_dpd: ketuaDpd.trim() || null,
        sekretaris_dpd: sekretarisDpd.trim() || null,
        alamat_sekretariat: alamatSekretariat.trim() || null,
        email_sekretariat: emailSekretariat.trim() || null,
        telepon_sekretariat: teleponSekretariat.trim() || null,
        nomor_sk: nomorSk.trim() || null,
        tanggal_sk: tanggalSk || null,
        masa_bakti_selesai: masaBaktiSelesai || null,
        aset_showroom: asetList,
        program_daerah: programList,
      }

      // Simpan hanya path relatif ke database (mendukung kolom file_sk_url maupun dokumen_sk_url)
      const preferFileSkCol = dpd.file_sk_url !== undefined
      const primaryCol = preferFileSkCol ? 'file_sk_url' : 'dokumen_sk_url'
      const altCol = preferFileSkCol ? 'dokumen_sk_url' : 'file_sk_url'

      let savedPayload: Record<string, unknown> = { ...basePayload, [primaryCol]: nextSkPath }
      let { error } = await supabase.from('dpd').update(savedPayload).eq('id', dpd.id)

      // Jika kolom utama tidak ada, coba kolom alternatif (file_sk_url <-> dokumen_sk_url)
      if (error && (error.code === '42703' || error.message.toLowerCase().includes(primaryCol))) {
        savedPayload = { ...basePayload, [altCol]: nextSkPath }
        const altTry = await supabase.from('dpd').update(savedPayload).eq('id', dpd.id)
        error = altTry.error
      }

      // Fallback aman bila kolom SK belum ditambahkan dan user tidak mengubah lampiran SK
      if (
        error &&
        !skChanged &&
        (error.code === '42703' ||
          error.message.toLowerCase().includes('dokumen_sk_url') ||
          error.message.toLowerCase().includes('file_sk_url'))
      ) {
        savedPayload = basePayload
        const retry = await supabase.from('dpd').update(basePayload).eq('id', dpd.id)
        error = retry.error
      }

      if (error) {
        if (newlyUploadedPath) {
          await supabase.storage.from('sk-dpd').remove([newlyUploadedPath])
        }
        if (
          error.message.toLowerCase().includes('dokumen_sk_url') ||
          error.message.toLowerCase().includes('file_sk_url')
        ) {
          throw new Error(
            'Kolom lampiran SK belum tersedia di database. Jalankan migrasi supabase/migrations/2026_sk_dpd_storage.sql di Supabase SQL Editor.',
          )
        }
        if (error.message.toLowerCase().includes('column') || error.code === '42703') {
          throw new Error(
            'Kolom tata kelola DPD belum tersedia di database. Jalankan migrasi supabase/migrations/2026_governance_phase1.sql di Supabase SQL Editor.',
          )
        }
        throw new Error(error.message)
      }

      // Hapus file SK lama di bucket 'sk-dpd' bila diganti atau dihapus (best effort)
      if (existingSkPath && existingSkPath !== nextSkPath && !/^https?:\/\//i.test(existingSkPath)) {
        await supabase.storage.from('sk-dpd').remove([existingSkPath])
      }

      // Hitung ringkasan kolom yang diubah untuk catatan Audit Log
      const changedFields: string[] = []
      if ((dpd.ketua_dpd ?? '') !== ketuaDpd.trim()) changedFields.push('Ketua DPD')
      if ((dpd.sekretaris_dpd ?? '') !== sekretarisDpd.trim()) changedFields.push('Sekretaris DPD')
      if ((dpd.alamat_sekretariat ?? '') !== alamatSekretariat.trim()) changedFields.push('Alamat Sekretariat')
      if ((dpd.email_sekretariat ?? '') !== emailSekretariat.trim()) changedFields.push('Email Sekretariat')
      if ((dpd.telepon_sekretariat ?? '') !== teleponSekretariat.trim()) changedFields.push('Telepon Sekretariat')
      if ((dpd.nomor_sk ?? '') !== nomorSk.trim()) changedFields.push('Nomor SK DPP')
      if ((dpd.tanggal_sk?.slice(0, 10) ?? '') !== tanggalSk) changedFields.push('Tanggal SK')
      if ((dpd.masa_bakti_selesai?.slice(0, 10) ?? '') !== masaBaktiSelesai) changedFields.push('Masa Bakti / Status Musda')
      if (JSON.stringify(normalizeAsetShowroom(dpd.aset_showroom)) !== JSON.stringify(asetList)) {
        changedFields.push('Aset & Showroom')
      }
      if (JSON.stringify(normalizeProgramDaerah(dpd.program_daerah)) !== JSON.stringify(programList)) {
        changedFields.push('Program Daerah')
      }
      if (removeExistingSk && !skCompressed) changedFields.push('Hapus Lampiran SK')

      // Catat Audit Log pembaruan data & legalitas DPD
      const musdaStatus = getMusdaStatus(masaBaktiSelesai || null)
      void logAuditActivity({
        module: 'Tata Kelola DPD',
        action: 'Perbarui Data & Legalitas DPD',
        targetId: dpd.id,
        targetLabel: dpd.name,
        details: {
          field_diubah: changedFields.length > 0 ? changedFields : ['Profil & Legalitas DPD'],
          ketua_dpd: ketuaDpd.trim() || '-',
          nomor_sk: nomorSk.trim() || '-',
          tanggal_sk: tanggalSk || '-',
          masa_bakti_selesai: masaBaktiSelesai || '-',
          status_musda: musdaStatus.label,
        },
      })

      // Catat Audit Log khusus bila ada unggah/ganti file PDF SK DPP
      if (skCompressed && newlyUploadedPath) {
        void logAuditActivity({
          module: 'Tata Kelola DPD',
          action: 'Unggah File SK DPP',
          targetId: dpd.id,
          targetLabel: dpd.name,
          details: {
            nama_file: skCompressed.file.name,
            ukuran_asli: formatPdfBytes(skCompressed.originalSize),
            ukuran_unggah: formatPdfBytes(skCompressed.compressedSize),
            penghematan_persen: skCompressed.savedPercent,
            storage_path: newlyUploadedPath,
          },
        })
      }

      setExistingSkPath(nextSkPath)
      setSkCompressed(null)
      setRemoveExistingSk(false)
      toast.success(`Data tata kelola ${dpd.name} berhasil disimpan.`)
      onSaved({ ...dpd, ...basePayload, file_sk_url: nextSkPath, dokumen_sk_url: nextSkPath })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan data DPD.')
      setBusy(false)
    }
  }

  const healthBarCls =
    liveHealth.score >= 80
      ? 'bg-[#0D6E62] dark:bg-[#2DD4BF]'
      : liveHealth.score >= 50
        ? 'bg-[#D4A338]'
        : 'bg-rose-500'

  const tabs: { key: ModalTab; label: string; icon: typeof Building2; count?: number }[] = [
    { key: 'profil', label: '1. Profil & SK Kepengurusan', icon: Building2 },
    { key: 'aset', label: '2. Aset & Showroom', icon: Store, count: asetList.length },
    { key: 'program', label: '3. Program Daerah', icon: ClipboardList, count: programList.length },
  ]

  return (
    <Modal
      title={`${canEdit ? 'Kelola Tata Kelola' : 'Detail Tata Kelola'} · ${dpd.name}`}
      onClose={busy ? () => undefined : onClose}
      wide
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#1F3834]"
          >
            {canEdit ? 'Batal' : 'Tutup'}
          </button>
          {canEdit && (
            <button
              type="submit"
              form="dpd-governance-form"
              disabled={busy || compressingPdf}
              className="btn-primary"
            >
              {(busy || compressingPdf) && <Loader2 className="h-4 w-4 animate-spin" />}
              {compressingPdf ? 'Mengompresi PDF…' : 'Simpan Perubahan DPD'}
            </button>
          )}
        </>
      }
    >
      {/* Banner Read-Only bagi Admin DPD yang membuka wilayah DPD lain */}
      {!canEdit && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            <strong>Mode Lihat Saja.</strong> Sebagai Admin DPD, Anda dapat melihat ringkasan nasional dan hanya dapat mengubah data wilayah DPD Anda sendiri.
          </span>
        </div>
      )}

      {/* Live Health Score Scorecard Banner */}
      <div className="mb-4 rounded-xl border border-slate-200 bg-[#F7F8F6] p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
              Health Score Tata Kelola DPD
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Data Anggota ({liveHealth.memberScore}/40%) · Profil SK ({liveHealth.profileScore}/30%) · Keaktifan &amp; Aset/Program ({liveHealth.activityScore}/30%)
            </div>
          </div>
          <div className="text-right">
            <span className="text-2xl font-extrabold text-[#08473F] dark:text-[#2DD4BF]">{liveHealth.score}%</span>
            <span className="ml-1.5 text-xs text-slate-500">
              ({activeMembers}/{totalMembers} anggota aktif)
            </span>
          </div>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#132421]">
          <div className={`h-full rounded-full transition-all duration-300 ${healthBarCls}`} style={{ width: `${liveHealth.score}%` }} />
        </div>
      </div>

      {/* Navigasi 3 Bagian Modal */}
      <div className="mb-5 flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-3 dark:border-[#1F3834]">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.key
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300 dark:hover:bg-[#1F3834]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{t.label}</span>
              {typeof t.count === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-current'
                      : 'bg-slate-100 text-slate-600 dark:bg-[#1F3834] dark:text-slate-300'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <form id="dpd-governance-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
        {/* ==================== BAGIAN 1: PROFIL & SK KEPENGURUSAN ==================== */}
        {activeTab === 'profil' && (
          <div className="space-y-4">
            <MusdaPreviewBadge masaBakti={masaBaktiSelesai} />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Nama Ketua DPD
                </label>
                <input
                  className="input-base disabled:opacity-70"
                  placeholder="Nama lengkap Ketua DPD"
                  value={ketuaDpd}
                  disabled={!canEdit}
                  onChange={(e) => setKetuaDpd(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Sekretaris DPD
                </label>
                <input
                  className="input-base disabled:opacity-70"
                  placeholder="Nama lengkap Sekretaris DPD"
                  value={sekretarisDpd}
                  disabled={!canEdit}
                  onChange={(e) => setSekretarisDpd(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Alamat Sekretariat DPD
                </label>
                <textarea
                  rows={2}
                  className="input-base disabled:opacity-70"
                  placeholder="Alamat lengkap kantor sekretariat DPD"
                  value={alamatSekretariat}
                  disabled={!canEdit}
                  onChange={(e) => setAlamatSekretariat(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Email Sekretariat
                </label>
                <input
                  type="email"
                  className="input-base disabled:opacity-70"
                  placeholder="sekretariat.dpd@himki.id"
                  value={emailSekretariat}
                  disabled={!canEdit}
                  onChange={(e) => setEmailSekretariat(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  No. HP / Telp Sekretariat
                </label>
                <input
                  type="tel"
                  className="input-base disabled:opacity-70"
                  placeholder="0812-xxxx-xxxx"
                  value={teleponSekretariat}
                  disabled={!canEdit}
                  onChange={(e) => setTeleponSekretariat(e.target.value)}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F7F8F6]/70 p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
              <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
                Legalitas SK DPP &amp; Masa Bakti Kepengurusan
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Nomor SK DPP
                  </label>
                  <input
                    className="input-base font-mono text-xs disabled:opacity-70"
                    placeholder="SK-012/DPP-HIMKI/2024"
                    value={nomorSk}
                    disabled={!canEdit}
                    onChange={(e) => setNomorSk(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Tanggal SK
                  </label>
                  <input
                    type="date"
                    className="input-base disabled:opacity-70"
                    value={tanggalSk}
                    disabled={!canEdit}
                    onChange={(e) => setTanggalSk(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Berakhir Masa Bakti (Musda)
                  </label>
                  <input
                    type="date"
                    className="input-base disabled:opacity-70"
                    value={masaBaktiSelesai}
                    disabled={!canEdit}
                    onChange={(e) => setMasaBaktiSelesai(e.target.value)}
                  />
                </div>
              </div>

              {/* Unggah Dokumen PDF SK DPP (Kompresi Otomatis Client-Side -> bucket privat 'sk-dpd') */}
              <div className="mt-4 border-t border-slate-200/80 pt-4 dark:border-[#1F3834]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Dokumen PDF SK DPP (Opsional)
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Maksimal 15 MB. File di atas 600 KB otomatis dikompresi di browser agar ringan namun stempel &amp; tanda tangan tetap tajam.
                    </p>
                  </div>

                  {canEdit && (
                    <label
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200 dark:hover:bg-[#1F3834] ${
                        compressingPdf || busy ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      <FileUp className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                      {existingSkPath && !removeExistingSk ? 'Ganti File PDF SK' : 'Pilih File PDF SK'}
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={(e) => void handleSelectSkPdf(e)}
                        disabled={compressingPdf || busy}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {/* Status Mengompresi PDF */}
                {compressingPdf && (
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    <span>
                      Mengompresi PDF…
                      {compressProgress
                        ? ` (halaman ${compressProgress.page} dari ${compressProgress.total})`
                        : ''}
                    </span>
                  </div>
                )}

                {/* Badge Ringkasan Hasil Kompresi Siap Unggah */}
                {skCompressed && !compressingPdf && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <div className="font-semibold">
                          {skCompressed.wasCompressed
                            ? `Siap unggah: ${formatPdfBytes(skCompressed.compressedSize)} (hemat ${skCompressed.savedPercent}% dari ${formatPdfBytes(skCompressed.originalSize)})`
                            : `Siap unggah: ${formatPdfBytes(skCompressed.compressedSize)} (ukuran asli sudah optimal)`}
                        </div>
                        <div className="mt-0.5 text-[11px] opacity-85">
                          {skCompressed.file.name}
                          {skCompressed.pageCount ? ` · ${skCompressed.pageCount} halaman` : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSkCompressed(null)}
                      disabled={busy}
                      title="Batalkan file terpilih"
                      className="rounded p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* Lampiran PDF SK yang Sudah Tersimpan di Supabase Storage */}
                {existingSkPath && !removeExistingSk && !skCompressed && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs dark:border-[#1F3834] dark:bg-[#132421]">
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                      <FileText className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span className="font-medium">Dokumen SK DPP tersimpan (PDF)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleOpenExistingSk()}
                        disabled={openingSk}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-[#1F3834] dark:text-slate-200 dark:hover:bg-[#1F3834]"
                      >
                        {openingSk ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ExternalLink className="h-3 w-3" />
                        )}
                        Lihat PDF SK
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setRemoveExistingSk(true)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {removeExistingSk && !skCompressed && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <span>Lampiran PDF SK akan dihapus saat Anda menekan <strong>Simpan Perubahan DPD</strong>.</span>
                    <button
                      type="button"
                      onClick={() => setRemoveExistingSk(false)}
                      className="font-semibold underline"
                    >
                      Urungkan
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== BAGIAN 2: DIREKTORI ASET & SHOWROOM BERSAMA ==================== */}
        {activeTab === 'aset' && (
          <div className="space-y-4">
            {canEdit && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F7F8F6]/70 p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div className="text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
                  Tambah Aset Showroom / Sentra Daerah
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Nama Aset / Showroom *
                    </label>
                    <input
                      className="input-base py-2 text-xs"
                      placeholder="contoh: Furniparc Solo Raya"
                      value={newAsetNama}
                      onChange={(e) => setNewAsetNama(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Status Kepemilikan / Kemitraan
                    </label>
                    <select
                      className="input-base py-2 text-xs"
                      value={newAsetStatus}
                      onChange={(e) => setNewAsetStatus(e.target.value)}
                    >
                      {OWNERSHIP_PRESETS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Lokasi / Alamat
                    </label>
                    <input
                      className="input-base py-2 text-xs"
                      placeholder="Alamat showroom / kawasan sentra"
                      value={newAsetLokasi}
                      onChange={(e) => setNewAsetLokasi(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Keterangan Singkat
                    </label>
                    <input
                      className="input-base py-2 text-xs"
                      placeholder="Luas, kapasitas tenant UKM, fasilitas, dll."
                      value={newAsetKet}
                      onChange={(e) => setNewAsetKet(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={addAset}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E62] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#095249] dark:bg-[#D4A338] dark:text-[#08473F] dark:hover:bg-[#E3BC5A]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah ke Daftar Aset
                  </button>
                </div>
              </div>
            )}

            {asetList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
                <Store className="mx-auto mb-2 h-7 w-7 text-slate-300 dark:text-slate-600" />
                Belum ada data aset showroom atau sentra bersama yang dicatat untuk DPD ini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {asetList.map((aset) => (
                  <div
                    key={aset.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/80"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">{aset.nama}</span>
                        {aset.status_kepemilikan && (
                          <span className="rounded-full bg-[#0D6E62]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0D6E62] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
                            {aset.status_kepemilikan}
                          </span>
                        )}
                      </div>
                      {aset.lokasi && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>{aset.lokasi}</span>
                        </div>
                      )}
                      {aset.keterangan && (
                        <div className="flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>{aset.keterangan}</span>
                        </div>
                      )}
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => removeAset(aset.id)}
                        aria-label={`Hapus aset ${aset.nama}`}
                        className="shrink-0 rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== BAGIAN 3: AGENDA PEMBINAAN & PROGRAM DAERAH ==================== */}
        {activeTab === 'program' && (
          <div className="space-y-4">
            {canEdit && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F7F8F6]/70 p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div className="text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
                  Tambah Agenda Pembinaan / Program Daerah
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Nama Kegiatan / Program *
                    </label>
                    <input
                      className="input-base py-2 text-xs"
                      placeholder="contoh: Pelatihan Desain Ekspor & Kurasi UKM Mebel"
                      value={newProgNama}
                      onChange={(e) => setNewProgNama(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Tanggal / Periode
                    </label>
                    <input
                      className="input-base py-2 text-xs"
                      placeholder="contoh: 15 Mei 2026 atau Q3 2026"
                      value={newProgPeriode}
                      onChange={(e) => setNewProgPeriode(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Peserta UKM
                      </label>
                      <input
                        type="number"
                        min={0}
                        className="input-base py-2 text-xs"
                        placeholder="0"
                        value={newProgPeserta}
                        onChange={(e) => setNewProgPeserta(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Status
                      </label>
                      <select
                        className="input-base py-2 text-xs"
                        value={newProgStatus}
                        onChange={(e) => setNewProgStatus(e.target.value as ProgramDaerahStatus)}
                      >
                        <option value="Terlaksana">Terlaksana</option>
                        <option value="Rencana">Rencana</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={addProgram}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E62] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#095249] dark:bg-[#D4A338] dark:text-[#08473F] dark:hover:bg-[#E3BC5A]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Program
                  </button>
                </div>
              </div>
            )}

            {programList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
                <ClipboardList className="mx-auto mb-2 h-7 w-7 text-slate-300 dark:text-slate-600" />
                Belum ada catatan program lokal atau agenda pembinaan untuk DPD ini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {programList.map((prog) => (
                  <div
                    key={prog.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/80"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">{prog.nama_kegiatan}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            prog.status === 'Terlaksana'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                          }`}
                        >
                          {prog.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5" /> {prog.periode}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" /> {prog.jumlah_peserta.toLocaleString('id-ID')} peserta UKM
                        </span>
                      </div>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => removeProgram(prog.id)}
                        aria-label={`Hapus program ${prog.nama_kegiatan}`}
                        className="shrink-0 rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </Modal>
  )
}
