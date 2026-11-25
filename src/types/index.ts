export type UserRole = 'superadmin_dpp' | 'admin_dpd'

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
  last_sign_in_at?: string | null
  dpd?: Dpd | null
}
