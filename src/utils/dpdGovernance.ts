import { parseDateOnly } from '../lib/kta'
import type { DpdAsetShowroom, DpdGovernance, DpdProgramDaerah, ProgramDaerahStatus } from '../types'

export type MusdaLevel = 'red' | 'yellow' | 'green' | 'gray'

export interface MusdaStatusInfo {
  level: MusdaLevel
  label: string
  shortLabel: string
  daysRemaining: number | null
  countdownText: string
  needsAttention: boolean
  sortRank: number
}

export interface DpdHealthBreakdown {
  score: number
  memberScore: number
  profileScore: number
  activityScore: number
  profileFilled: number
  profileTotal: number
  hasActiveMembers: boolean
  hasAsetOrProgram: boolean
}

function isFilledText(v?: string | null): boolean {
  if (!v) return false
  const s = v.trim()
  return Boolean(s && s !== '-' && s.toLowerCase() !== 'null')
}

export function normalizeAsetShowroom(raw: unknown): DpdAsetShowroom[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `aset-${idx}`,
      nama: typeof item.nama === 'string' ? item.nama : '',
      lokasi: typeof item.lokasi === 'string' ? item.lokasi : '',
      status_kepemilikan: typeof item.status_kepemilikan === 'string' ? item.status_kepemilikan : '',
      keterangan: typeof item.keterangan === 'string' ? item.keterangan : '',
    }))
    .filter((a) => a.nama.trim().length > 0)
}

export function normalizeProgramDaerah(raw: unknown): DpdProgramDaerah[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `prog-${idx}`,
      nama_kegiatan: typeof item.nama_kegiatan === 'string' ? item.nama_kegiatan : '',
      periode: typeof item.periode === 'string' ? item.periode : '',
      jumlah_peserta: Number.isFinite(Number(item.jumlah_peserta)) ? Math.max(0, Math.round(Number(item.jumlah_peserta))) : 0,
      status: (item.status === 'Terlaksana' ? 'Terlaksana' : 'Rencana') as ProgramDaerahStatus,
    }))
    .filter((p) => p.nama_kegiatan.trim().length > 0)
}

function formatCountdown(days: number): string {
  if (days < 0) {
    const past = Math.abs(days)
    if (past >= 60) {
      const months = Math.floor(past / 30)
      return `Habis ${months} bln lalu (${past} hr)`
    }
    return `Habis ${past} hari lalu`
  }
  if (days === 0) return 'Berakhir hari ini'
  if (days < 30) return `Sisa ${days} hari`
  if (days < 90) {
    const months = Math.floor(days / 30)
    const rem = days % 30
    return rem > 0 ? `Sisa ${months} bln ${rem} hr` : `Sisa ${months} bulan`
  }
  if (days <= 180) {
    const months = Math.round(days / 30)
    return `Sisa ${months} bulan (${days} hr)`
  }
  if (days >= 365) {
    const years = Math.floor(days / 365)
    const remMonths = Math.floor((days % 365) / 30)
    return remMonths > 0 ? `Sisa ${years} thn ${remMonths} bln` : `Sisa ${years} tahun`
  }
  return `Sisa ${Math.floor(days / 30)} bulan`
}

/**
 * Tracker Masa Bakti SK & Alert Musda 18 DPD:
 * - Abu-abu: SK Belum Diinput (masa_bakti_selesai kosong)
 * - Merah: Wajib Musda / Masa Bakti Habis (sudah lewat atau sisa < 90 hari / H-3 bulan)
 * - Kuning: Persiapan Musda (sisa 90–180 hari / H-6 bulan)
 * - Hijau: SK Aktif (sisa > 180 hari)
 */
export function getMusdaStatus(masaBaktiSelesai?: string | null, now = new Date()): MusdaStatusInfo {
  const endDate = parseDateOnly(masaBaktiSelesai)
  if (!endDate) {
    return {
      level: 'gray',
      label: 'SK Belum Diinput',
      shortLabel: 'SK Belum Diinput',
      daysRemaining: null,
      countdownText: 'Masa bakti belum diisi',
      needsAttention: false,
      sortRank: 2,
    }
  }

  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.round((endDate.getTime() - todayLocal.getTime()) / 86_400_000)

  if (diffDays < 90) {
    return {
      level: 'red',
      label: 'Wajib Musda / Masa Bakti Habis',
      shortLabel: diffDays <= 0 ? 'Masa Bakti Habis' : 'Wajib Musda',
      daysRemaining: diffDays,
      countdownText: formatCountdown(diffDays),
      needsAttention: true,
      sortRank: 0,
    }
  }

  if (diffDays <= 180) {
    return {
      level: 'yellow',
      label: 'Persiapan Musda',
      shortLabel: 'Persiapan Musda',
      daysRemaining: diffDays,
      countdownText: formatCountdown(diffDays),
      needsAttention: true,
      sortRank: 1,
    }
  }

  return {
    level: 'green',
    label: 'SK Aktif',
    shortLabel: 'SK Aktif',
    daysRemaining: diffDays,
    countdownText: formatCountdown(diffDays),
    needsAttention: false,
    sortRank: 3,
  }
}

/**
 * Menghitung Health Score DPD (0–100%) berdasarkan bobot:
 * - 40% = Rata-rata skor kelengkapan data anggota di DPD tersebut (calculateMemberCompleteness)
 * - 30% = Kelengkapan profil kepengurusan DPD (ketua_dpd, nomor_sk, masa_bakti_selesai, alamat_sekretariat)
 * - 30% = Keaktifan program daerah / keanggotaan aktif (anggota aktif > 0 & memiliki aset/program daerah)
 */
export function calculateDpdHealthScore(
  dpd: DpdGovernance,
  avgMemberCompleteness: number,
  totalMembers: number,
  activeMembers: number,
): DpdHealthBreakdown {
  const clampedAvg = Math.min(100, Math.max(0, avgMemberCompleteness))
  const memberRaw = totalMembers > 0 ? (clampedAvg / 100) * 40 : 0

  const profileChecks = [
    isFilledText(dpd.ketua_dpd),
    isFilledText(dpd.nomor_sk),
    Boolean(parseDateOnly(dpd.masa_bakti_selesai)),
    isFilledText(dpd.alamat_sekretariat),
  ]
  const profileFilled = profileChecks.filter(Boolean).length
  const profileRaw = (profileFilled / 4) * 30

  const asetList = normalizeAsetShowroom(dpd.aset_showroom)
  const programList = normalizeProgramDaerah(dpd.program_daerah)
  const hasActiveMembers = activeMembers > 0
  const hasAsetOrProgram = asetList.length > 0 || programList.length > 0
  const activityScore = (hasActiveMembers ? 15 : 0) + (hasAsetOrProgram ? 15 : 0)

  const score = Math.min(100, Math.max(0, Math.round(memberRaw + profileRaw + activityScore)))

  return {
    score,
    memberScore: Math.round(memberRaw),
    profileScore: Math.round(profileRaw),
    activityScore,
    profileFilled,
    profileTotal: 4,
    hasActiveMembers,
    hasAsetOrProgram,
  }
}
