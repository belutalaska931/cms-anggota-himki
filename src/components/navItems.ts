import { BookOpen, Building2, Landmark, LayoutDashboard, LifeBuoy, ShieldCheck, Sparkles, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { STAFF_ROLES } from '../types'
import type { UserRole } from '../types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  roles?: UserRole[]
}

export const navItems: NavItem[] = [
  // Menu khusus Pengurus (DPP & 18 DPD)
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: STAFF_ROLES },
  { to: '/anggota', label: 'Data Anggota', icon: Users, roles: STAFF_ROLES },
  { to: '/youth', label: 'Youth HIMKI', icon: Sparkles, roles: STAFF_ROLES },
  { to: '/dpd-governance', label: 'Tata Kelola 18 DPD', icon: Landmark, roles: STAFF_ROLES },
  { to: '/helpdesk', label: 'Helpdesk & Aspirasi', icon: LifeBuoy, roles: STAFF_ROLES },
  { to: '/admin-dpd', label: 'Manajemen Admin DPD', icon: ShieldCheck, roles: ['superadmin_dpp'] },
  { to: '/petunjuk', label: 'Petunjuk Penggunaan', icon: BookOpen, roles: STAFF_ROLES },
  // Menu khusus Anggota (Self-Service Member Portal)
  { to: '/my-company', label: 'Profil Perusahaan & KTA Saya', icon: Building2, roles: ['member'] },
  { to: '/member-helpdesk', label: 'Advokasi & Helpdesk', icon: LifeBuoy, roles: ['member'] },
  { to: '/help', label: 'Panduan Anggota', icon: BookOpen, roles: ['member'] },
]

export function itemsForRole(role: UserRole): NavItem[] {
  return navItems
    .filter((i) => !i.roles || i.roles.includes(role))
    .map((item) =>
      role === 'admin_dpd' && item.to === '/dpd-governance'
        ? { ...item, label: 'Tata Kelola DPD Saya' }
        : item,
    )
}
