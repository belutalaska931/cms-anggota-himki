export type UserRole = 'superadmin_dpp' | 'admin_pusat' | 'admin_dpd' | 'member'

export const STAFF_ROLES: UserRole[] = ['superadmin_dpp', 'admin_pusat', 'admin_dpd']

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin_dpp: 'Superadmin IT',
  admin_pusat: 'Admin Sekretariat DPP',
  admin_dpd: 'Admin DPD',
  member: 'Anggota HIMKI',
}

export interface DpdAsetShowroom {
  id: string
  nama: string
  lokasi: string
  status_kepemilikan: string
  keterangan: string
}

export type ProgramDaerahStatus = 'Terlaksana' | 'Rencana'

export interface DpdProgramDaerah {
  id: string
  nama_kegiatan: string
  periode: string
  jumlah_peserta: number
  status: ProgramDaerahStatus
}

export interface Dpd {
  id: string
  name: string
}

export interface DpdGovernance extends Dpd {
  ketua_dpd?: string | null
  sekretaris_dpd?: string | null
  alamat_sekretariat?: string | null
  email_sekretariat?: string | null
  telepon_sekretariat?: string | null
  nomor_sk?: string | null
  tanggal_sk?: string | null
  masa_bakti_selesai?: string | null
  file_sk_url?: string | null
  dokumen_sk_url?: string | null
  aset_showroom?: DpdAsetShowroom[] | null
  program_daerah?: DpdProgramDaerah[] | null
}

export interface Profile {
  id: string
  full_name: string
  role: UserRole
  dpd_id: string | null
  email?: string | null
  avatar_url?: string | null
  created_at?: string | null
  last_sign_in_at?: string | null
  dpd?: Dpd | null
}
