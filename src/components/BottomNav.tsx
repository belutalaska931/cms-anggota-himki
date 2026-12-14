import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { itemsForRole } from './navItems'

const shortLabel: Record<string, string> = {
  '/dpd-governance': '18 DPD',
  '/admin-dpd': 'Admin DPD',
  '/petunjuk': 'Panduan',
  '/anggota': 'Anggota',
  '/my-company': 'Perusahaan',
  '/help': 'Panduan',
}

export default function BottomNav() {
  const { profile } = useAuth()
  if (!profile) return null
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-[#1F3834] dark:bg-[#132421] lg:hidden">
      {itemsForRole(profile.role).map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
              isActive ? 'text-[#0D6E62] dark:text-[#2DD4BF]' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <Icon className="h-5 w-5" />
          {to === '/dpd-governance' && profile.role === 'admin_dpd' ? 'DPD Saya' : (shortLabel[to] ?? label)}
        </NavLink>
      ))}
    </nav>
  )
}
