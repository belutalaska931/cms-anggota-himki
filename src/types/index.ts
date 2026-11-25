export type UserRole = 'superadmin_dpp' | 'admin_pusat' | 'admin_dpd'

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin_dpp: 'Superadmin IT',
  admin_pusat: 'Admin Sekretariat DPP',
  admin_dpd: 'Admin DPD',
}

export interface Dpd {
  id: string
  name: string
}

export interface Profile {
  id: string
  full_name: string
  role: UserRole
  dpd_id: string | null
  email?: string | null
  avatar_url?: string | null
  last_sign_in_at?: string | null
  dpd?: Dpd | null
}
