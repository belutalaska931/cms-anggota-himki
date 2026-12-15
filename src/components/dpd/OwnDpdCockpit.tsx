import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Store,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { formatIdDate, parseDateOnly } from '../../lib/kta'
import { useToast } from '../../context/ToastContext'
import {
  calculateDpdHealthScore,
  getMusdaStatus,
  normalizeAsetShowroom,
  normalizeProgramDaerah,
} from '../../utils/dpdGovernance'
import { openAuthenticatedStoragePdf } from '../../utils/securePdfManager'
import { logAuditActivity } from '../../utils/auditLogger'
import type { DpdAsetShowroom, DpdGovernance, DpdProgramDaerah, ProgramDaerahStatus } from '../../types'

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
  totalMembers: number
  activeMembers: number
  avgMemberCompleteness: number
  onOpenEditProfilSk: () => void
  onUpdated: (updated: DpdGovernance) => void
}

export default function OwnDpdCockpit({
  dpd,
  totalMembers,
  activeMembers,
  avgMemberCompleteness,
  onOpenEditProfilSk,
  onUpdated,
}: Props) {
  const toast = useToast()

  // State lokal Aset Showroom (sinkron dengan props dpd)
  const [asetList, setAsetList] = useState<DpdAsetShowroom[]>(() => normalizeAsetShowroom(dpd.aset_showroom))
  const [newAsetNama, setNewAsetNama] = useState('')
  const [newAsetLokasi, setNewAsetLokasi] = useState('')
  const [newAsetStatus, setNewAsetStatus] = useState<string>('Milik DPD')
  const [newAsetKet, setNewAsetKet] = useState('')
  const [editingAsetId, setEditingAsetId] = useState<string | null>(null)
  const [editAsetDraft, setEditAsetDraft] = useState<DpdAsetShowroom | null>(null)
  const [savingAset, setSavingAset] = useState(false)

  // State lokal Program Daerah (sinkron dengan props dpd)
  const [programList, setProgramList] = useState<DpdProgramDaerah[]>(() => normalizeProgramDaerah(dpd.program_daerah))
  const [newProgNama, setNewProgNama] = useState('')
  const [newProgPeriode, setNewProgPeriode] = useState('')
  const [newProgPeserta, setNewProgPeserta] = useState('')
  const [newProgStatus, setNewProgStatus] = useState<ProgramDaerahStatus>('Terlaksana')
  const [editingProgId, setEditingProgId] = useState<string | null>(null)
  const [editProgDraft, setEditProgDraft] = useState<DpdProgramDaerah | null>(null)
  const [savingProg, setSavingProg] = useState(false)
  const [openingSk, setOpeningSk] = useState(false)

  const skFilePath = dpd.file_sk_url ?? dpd.dokumen_sk_url ?? null

  const handleOpenSkPdf = async () => {
    if (!skFilePath) return
    setOpeningSk(true)
    try {
      await openAuthenticatedStoragePdf('sk-dpd', skFilePath)
      void logAuditActivity({
        module: 'Tata Kelola DPD',
        action: 'Akses / Lihat Dokumen SK DPP',
        targetId: dpd.id,
        targetLabel: dpd.name,
        details: {
          nomor_sk: dpd.nomor_sk || '-',
          storage_path: skFilePath,
        },
      })
    } catch (err) {
      toast.error(`Gagal membuka PDF SK: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
    } finally {
      setOpeningSk(false)
    }
  }

  useEffect(() => {
    setAsetList(normalizeAsetShowroom(dpd.aset_showroom))
    setProgramList(normalizeProgramDaerah(dpd.program_daerah))
  }, [dpd])

  const liveDpd = useMemo<DpdGovernance>(
    () => ({ ...dpd, aset_showroom: asetList, program_daerah: programList }),
    [dpd, asetList, programList],
  )
  const health = useMemo(
    () => calculateDpdHealthScore(liveDpd, avgMemberCompleteness, totalMembers, activeMembers),
    [liveDpd, avgMemberCompleteness, totalMembers, activeMembers],
  )
  const musda = useMemo(() => getMusdaStatus(dpd.masa_bakti_selesai), [dpd.masa_bakti_selesai])
  const tanggalSkDate = parseDateOnly(dpd.tanggal_sk)
  const masaBaktiDate = parseDateOnly(dpd.masa_bakti_selesai)

  const persistAset = async (nextList: DpdAsetShowroom[], successMsg: string) => {
    setSavingAset(true)
    const { error } = await supabase
      .from('dpd')
      .update({ aset_showroom: nextList })
      .eq('id', dpd.id)
    setSavingAset(false)
    if (error) {
      toast.error(`Gagal menyimpan aset showroom: ${error.message}`)
      return false
    }
    setAsetList(nextList)
    onUpdated({ ...liveDpd, aset_showroom: nextList })
    toast.success(successMsg)
    void logAuditActivity({
      module: 'Tata Kelola DPD',
      action: 'Perbarui Data & Legalitas DPD',
      targetId: dpd.id,
      targetLabel: dpd.name,
      details: {
        bagian: 'Aset & Showroom',
        keterangan: successMsg,
        total_aset: nextList.length,
      },
    })
    return true
  }

  const persistProgram = async (nextList: DpdProgramDaerah[], successMsg: string) => {
    setSavingProg(true)
    const { error } = await supabase
      .from('dpd')
      .update({ program_daerah: nextList })
      .eq('id', dpd.id)
    setSavingProg(false)
    if (error) {
      toast.error(`Gagal menyimpan program daerah: ${error.message}`)
      return false
    }
    setProgramList(nextList)
    onUpdated({ ...liveDpd, program_daerah: nextList })
    toast.success(successMsg)
    void logAuditActivity({
      module: 'Tata Kelola DPD',
      action: 'Perbarui Data & Legalitas DPD',
      targetId: dpd.id,
      targetLabel: dpd.name,
      details: {
        bagian: 'Program Daerah',
        keterangan: successMsg,
        total_program: nextList.length,
      },
    })
    return true
  }

  const handleAddAset = async () => {
    const nama = newAsetNama.trim()
    if (!nama) {
      toast.error('Nama aset/showroom wajib diisi.')
      return
    }
    const next: DpdAsetShowroom[] = [
      ...asetList,
      {
        id: crypto.randomUUID(),
        nama,
        lokasi: newAsetLokasi.trim(),
        status_kepemilikan: newAsetStatus.trim() || 'Milik DPD',
        keterangan: newAsetKet.trim(),
      },
    ]
    const ok = await persistAset(next, `Aset "${nama}" ditambahkan.`)
    if (ok) {
      setNewAsetNama('')
      setNewAsetLokasi('')
      setNewAsetKet('')
    }
  }

  const handleSaveEditAset = async () => {
    if (!editAsetDraft || !editAsetDraft.nama.trim()) {
      toast.error('Nama aset/showroom tidak boleh kosong.')
      return
    }
    const next = asetList.map((a) =>
      a.id === editAsetDraft.id
        ? {
            ...editAsetDraft,
            nama: editAsetDraft.nama.trim(),
            lokasi: editAsetDraft.lokasi.trim(),
            keterangan: editAsetDraft.keterangan.trim(),
          }
        : a,
    )
    const ok = await persistAset(next, 'Perubahan aset showroom disimpan.')
    if (ok) {
      setEditingAsetId(null)
      setEditAsetDraft(null)
    }
  }

  const handleDeleteAset = async (aset: DpdAsetShowroom) => {
    const next = asetList.filter((a) => a.id !== aset.id)
    await persistAset(next, `Aset "${aset.nama}" dihapus.`)
  }

  const handleAddProgram = async () => {
    const nama = newProgNama.trim()
    if (!nama) {
      toast.error('Nama kegiatan/program daerah wajib diisi.')
      return
    }
    const peserta = Number(newProgPeserta.replace(/\D/g, '')) || 0
    const next: DpdProgramDaerah[] = [
      ...programList,
      {
        id: crypto.randomUUID(),
        nama_kegiatan: nama,
        periode: newProgPeriode.trim() || '-',
        jumlah_peserta: peserta,
        status: newProgStatus,
      },
    ]
    const ok = await persistProgram(next, `Program "${nama}" ditambahkan.`)
    if (ok) {
      setNewProgNama('')
      setNewProgPeriode('')
      setNewProgPeserta('')
    }
  }

  const handleSaveEditProgram = async () => {
    if (!editProgDraft || !editProgDraft.nama_kegiatan.trim()) {
      toast.error('Nama kegiatan tidak boleh kosong.')
      return
    }
    const next = programList.map((p) =>
      p.id === editProgDraft.id
        ? {
            ...editProgDraft,
            nama_kegiatan: editProgDraft.nama_kegiatan.trim(),
            periode: editProgDraft.periode.trim() || '-',
            jumlah_peserta: Math.max(0, Math.round(Number(editProgDraft.jumlah_peserta) || 0)),
          }
        : p,
    )
    const ok = await persistProgram(next, 'Perubahan program daerah disimpan.')
    if (ok) {
      setEditingProgId(null)
      setEditProgDraft(null)
    }
  }

  const handleDeleteProgram = async (prog: DpdProgramDaerah) => {
    const next = programList.filter((p) => p.id !== prog.id)
    await persistProgram(next, `Program "${prog.nama_kegiatan}" dihapus.`)
  }

  const musdaBannerStyle = {
    red: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200',
    yellow:
      'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200',
    green:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200',
    gray: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300',
  }[musda.level]

  const healthBarCls =
    health.score >= 80
      ? 'bg-[#0D6E62] dark:bg-[#2DD4BF]'
      : health.score >= 50
        ? 'bg-[#D4A338]'
        : 'bg-rose-500'

  return (
    <div className="space-y-6">
      {/* Baris Atas: Kartu Status SK & Profil DPD + Kartu Health Score Wilayah */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Kartu Status SK Kepengurusan & Countdown Alarm Musda */}
        <div className="card flex flex-col justify-between space-y-4 p-5 xl:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0D6E62]/10 text-[#0D6E62] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-[#08473F] dark:text-[#2DD4BF]">{dpd.name}</h2>
                    <span className="rounded-full bg-[#D4A338] px-2.5 py-0.5 text-[10px] font-bold text-[#08473F]">
                      Wilayah Anda
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      No. SK DPP: {dpd.nomor_sk || 'Belum diinput'}
                    </p>
                    {skFilePath && (
                      <button
                        type="button"
                        onClick={() => void handleOpenSkPdf()}
                        disabled={openingSk}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200 dark:hover:bg-[#1F3834]"
                      >
                        {openingSk ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <FileText className="h-3 w-3 text-rose-500" />
                        )}
                        <span>Lihat SK</span>
                        <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <button type="button" onClick={onOpenEditProfilSk} className="btn-primary text-xs">
                <Pencil className="h-3.5 w-3.5" /> Edit Profil &amp; SK DPD
              </button>
            </div>

            {/* Countdown Alarm Musda */}
            <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${musdaBannerStyle}`}>
              <div className="flex items-center gap-2 font-bold">
                {musda.level === 'red' || musda.level === 'yellow' ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : musda.level === 'green' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <CalendarClock className="h-4 w-4 shrink-0" />
                )}
                <span>Status SK &amp; Alarm Musda: {musda.label}</span>
              </div>
              <div className="font-semibold">
                {musda.countdownText}
                {masaBaktiDate ? ` · Berakhir ${formatIdDate(masaBaktiDate)}` : ''}
              </div>
            </div>

            {/* Detail Pimpinan & Sekretariat */}
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-[#F7F8F6]/70 p-3 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Pimpinan Daerah
                </div>
                <div className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-200">
                  <div className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-[#0D6E62] dark:text-[#2DD4BF]" />
                    <span>Ketua: <strong>{dpd.ketua_dpd || 'Belum diisi'}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>Sekretaris: <strong>{dpd.sekretaris_dpd || 'Belum diisi'}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                    <span>Tanggal SK: <strong>{tanggalSkDate ? formatIdDate(tanggalSkDate) : 'Belum diisi'}</strong></span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#F7F8F6]/70 p-3 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Sekretariat DPD
                </div>
                <div className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-200">
                  <div className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6E62] dark:text-[#2DD4BF]" />
                    <span>{dpd.alamat_sekretariat || 'Alamat sekretariat belum diisi'}</span>
                  </div>
                  {dpd.email_sekretariat && (
                    <div className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="break-all">{dpd.email_sekretariat}</span>
                    </div>
                  )}
                  {dpd.telepon_sekretariat && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{dpd.telepon_sekretariat}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Kartu Health Score DPD Wilayah & Rincian Indikator */}
        <div className="card flex flex-col justify-between space-y-4 p-5 xl:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-[#D4A338]" />
                <h2 className="text-base font-bold text-[#08473F] dark:text-[#2DD4BF]">
                  Health Score DPD Wilayah
                </h2>
              </div>
              <span className="text-3xl font-extrabold text-[#08473F] dark:text-[#2DD4BF]">
                {health.score}%
              </span>
            </div>

            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#0D1917]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${healthBarCls}`}
                style={{ width: `${health.score}%` }}
              />
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-[#F7F8F6]/70 px-3 py-2 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    1. Kelengkapan Data Anggota DPD
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Rata-rata {avgMemberCompleteness}% dari {totalMembers.toLocaleString('id-ID')} anggota terdaftar
                  </div>
                </div>
                <span className="font-mono font-bold text-[#0D6E62] dark:text-[#2DD4BF]">
                  {health.memberScore}/40%
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-[#F7F8F6]/70 px-3 py-2 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    2. Kelengkapan Profil &amp; SK Kepengurusan
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {health.profileFilled}/{health.profileTotal} atribut utama (Ketua, SK, Masa Bakti, Alamat)
                  </div>
                </div>
                <span className="font-mono font-bold text-[#0D6E62] dark:text-[#2DD4BF]">
                  {health.profileScore}/30%
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-[#F7F8F6]/70 px-3 py-2 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    3. Keaktifan Program &amp; Aset Daerah
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeMembers} anggota aktif · {asetList.length} aset showroom · {programList.length} program
                  </div>
                </div>
                <span className="font-mono font-bold text-[#0D6E62] dark:text-[#2DD4BF]">
                  {health.activityScore}/30%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Baris Bawah: Pengelolaan Langsung (Inline) Aset Showroom & Program Daerah */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Direktori Aset & Showroom Bersama DPD */}
        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-[#1F3834]">
            <div className="flex items-center gap-2">
              <Store className="h-5 w-5 text-[#0D6E62] dark:text-[#2DD4BF]" />
              <div>
                <h3 className="text-base font-bold text-[#08473F] dark:text-[#2DD4BF]">
                  Direktori Aset &amp; Showroom Bersama ({asetList.length})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tambah, ubah, atau hapus showroom/sentra daerah secara langsung.
                </p>
              </div>
            </div>
          </div>

          {/* Form Tambah Aset Inline */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-[#F7F8F6]/80 p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/70">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                className="input-base py-2 text-xs"
                placeholder="Nama Aset / Showroom (cth: Furniparc Solo Raya) *"
                value={newAsetNama}
                onChange={(e) => setNewAsetNama(e.target.value)}
              />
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
              <input
                className="input-base py-2 text-xs"
                placeholder="Lokasi / Alamat"
                value={newAsetLokasi}
                onChange={(e) => setNewAsetLokasi(e.target.value)}
              />
              <input
                className="input-base py-2 text-xs"
                placeholder="Keterangan singkat (kapasitas, fasilitas)"
                value={newAsetKet}
                onChange={(e) => setNewAsetKet(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingAset}
                onClick={() => void handleAddAset()}
                className="btn-primary px-3 py-1.5 text-xs"
              >
                {savingAset ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Tambah Aset Showroom
              </button>
            </div>
          </div>

          {asetList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
              Belum ada aset showroom atau sentra daerah yang dicatat.
            </div>
          ) : (
            <div className="space-y-2.5">
              {asetList.map((aset) => {
                const isEditing = editingAsetId === aset.id && editAsetDraft
                if (isEditing) {
                  return (
                    <div
                      key={aset.id}
                      className="space-y-2 rounded-xl border border-[#0D6E62]/40 bg-teal-50/40 p-3 dark:border-[#2DD4BF]/30 dark:bg-[#0D1917]"
                    >
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          className="input-base py-1.5 text-xs"
                          value={editAsetDraft.nama}
                          onChange={(e) => setEditAsetDraft({ ...editAsetDraft, nama: e.target.value })}
                          placeholder="Nama aset"
                        />
                        <select
                          className="input-base py-1.5 text-xs"
                          value={editAsetDraft.status_kepemilikan}
                          onChange={(e) => setEditAsetDraft({ ...editAsetDraft, status_kepemilikan: e.target.value })}
                        >
                          {OWNERSHIP_PRESETS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                        <input
                          className="input-base py-1.5 text-xs"
                          value={editAsetDraft.lokasi}
                          onChange={(e) => setEditAsetDraft({ ...editAsetDraft, lokasi: e.target.value })}
                          placeholder="Lokasi"
                        />
                        <input
                          className="input-base py-1.5 text-xs"
                          value={editAsetDraft.keterangan}
                          onChange={(e) => setEditAsetDraft({ ...editAsetDraft, keterangan: e.target.value })}
                          placeholder="Keterangan"
                        />
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAsetId(null)
                            setEditAsetDraft(null)
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1F3834]"
                        >
                          <X className="h-3.5 w-3.5" /> Batal
                        </button>
                        <button
                          type="button"
                          disabled={savingAset}
                          onClick={() => void handleSaveEditAset()}
                          className="btn-primary px-2.5 py-1 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> Simpan
                        </button>
                      </div>
                    </div>
                  )
                }

                return (
                  <div
                    key={aset.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/60"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">{aset.nama}</span>
                        {aset.status_kepemilikan && (
                          <span className="rounded-full bg-[#0D6E62]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0D6E62] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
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
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAsetId(aset.id)
                          setEditAsetDraft({ ...aset })
                        }}
                        aria-label={`Edit aset ${aset.nama}`}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1F3834]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={savingAset}
                        onClick={() => void handleDeleteAset(aset)}
                        aria-label={`Hapus aset ${aset.nama}`}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Agenda Pembinaan & Program Daerah */}
        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-[#1F3834]">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#D4A338]" />
              <div>
                <h3 className="text-base font-bold text-[#08473F] dark:text-[#2DD4BF]">
                  Agenda Pembinaan &amp; Program Daerah ({programList.length})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Catat pelatihan, kurasi UKM, atau agenda kerja DPD Anda langsung di sini.
                </p>
              </div>
            </div>
          </div>

          {/* Form Tambah Program Inline */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-[#F7F8F6]/80 p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/70">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                className="input-base py-2 text-xs sm:col-span-2"
                placeholder="Nama Kegiatan / Program Pembinaan *"
                value={newProgNama}
                onChange={(e) => setNewProgNama(e.target.value)}
              />
              <input
                className="input-base py-2 text-xs"
                placeholder="Tanggal / Periode (cth: Q2 2026)"
                value={newProgPeriode}
                onChange={(e) => setNewProgPeriode(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  className="input-base py-2 text-xs"
                  placeholder="Peserta UKM"
                  value={newProgPeserta}
                  onChange={(e) => setNewProgPeserta(e.target.value)}
                />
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
            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingProg}
                onClick={() => void handleAddProgram()}
                className="btn-primary px-3 py-1.5 text-xs"
              >
                {savingProg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Tambah Program Daerah
              </button>
            </div>
          </div>

          {programList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
              Belum ada agenda pembinaan atau program lokal yang dicatat.
            </div>
          ) : (
            <div className="space-y-2.5">
              {programList.map((prog) => {
                const isEditing = editingProgId === prog.id && editProgDraft
                if (isEditing) {
                  return (
                    <div
                      key={prog.id}
                      className="space-y-2 rounded-xl border border-[#0D6E62]/40 bg-teal-50/40 p-3 dark:border-[#2DD4BF]/30 dark:bg-[#0D1917]"
                    >
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          className="input-base py-1.5 text-xs sm:col-span-2"
                          value={editProgDraft.nama_kegiatan}
                          onChange={(e) => setEditProgDraft({ ...editProgDraft, nama_kegiatan: e.target.value })}
                          placeholder="Nama kegiatan"
                        />
                        <input
                          className="input-base py-1.5 text-xs"
                          value={editProgDraft.periode}
                          onChange={(e) => setEditProgDraft({ ...editProgDraft, periode: e.target.value })}
                          placeholder="Periode"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            min={0}
                            className="input-base py-1.5 text-xs"
                            value={editProgDraft.jumlah_peserta}
                            onChange={(e) =>
                              setEditProgDraft({ ...editProgDraft, jumlah_peserta: Number(e.target.value) || 0 })
                            }
                          />
                          <select
                            className="input-base py-1.5 text-xs"
                            value={editProgDraft.status}
                            onChange={(e) =>
                              setEditProgDraft({ ...editProgDraft, status: e.target.value as ProgramDaerahStatus })
                            }
                          >
                            <option value="Terlaksana">Terlaksana</option>
                            <option value="Rencana">Rencana</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProgId(null)
                            setEditProgDraft(null)
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1F3834]"
                        >
                          <X className="h-3.5 w-3.5" /> Batal
                        </button>
                        <button
                          type="button"
                          disabled={savingProg}
                          onClick={() => void handleSaveEditProgram()}
                          className="btn-primary px-2.5 py-1 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> Simpan
                        </button>
                      </div>
                    </div>
                  )
                }

                return (
                  <div
                    key={prog.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/60"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">{prog.nama_kegiatan}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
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
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProgId(prog.id)
                          setEditProgDraft({ ...prog })
                        }}
                        aria-label={`Edit program ${prog.nama_kegiatan}`}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1F3834]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={savingProg}
                        onClick={() => void handleDeleteProgram(prog)}
                        aria-label={`Hapus program ${prog.nama_kegiatan}`}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
