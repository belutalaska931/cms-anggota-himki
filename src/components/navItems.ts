import { BookOpen, Landmark, LayoutDashboard, ShieldCheck, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { UserRole } from '../types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  roles?: UserRole[]
}

export const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/anggota', label: 'Data Anggota', icon: Users },
  { to: '/dpd-governance', label: 'Tata Kelola 18 DPD', icon: Landmark },
  { to: '/admin-dpd', label: 'Manajemen Admin DPD', icon: ShieldCheck, roles: ['superadmin_dpp'] },
  { to: '/petunjuk', label: 'Petunjuk Penggunaan', icon: BookOpen },
]

export function itemsForRole(role: UserRole): NavItem[] {
  return navItems.filter((i) => !i.roles || i.roles.includes(role))
}
