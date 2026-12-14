import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Info,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Store,
  Trash2,
  Users,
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

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!canEdit) return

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
    try {
      const payload = {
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

      const { error } = await supabase.from('dpd').update(payload).eq('id', dpd.id)
      if (error) {
        if (error.message.toLowerCase().includes('column') || error.code === '42703') {
          throw new Error(
            'Kolom tata kelola DPD belum tersedia di database. Jalankan migrasi supabase/migrations/2026_governance_phase1.sql di Supabase SQL Editor.',
          )
        }
        throw new Error(error.message)
      }

      toast.success(`Data tata kelola ${dpd.name} berhasil disimpan.`)
      onSaved({ ...dpd, ...payload })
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
            <button type="submit" form="dpd-governance-form" disabled={busy} className="btn-primary">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Perubahan DPD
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
