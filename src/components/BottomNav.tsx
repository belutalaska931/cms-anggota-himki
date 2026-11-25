import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { itemsForRole } from './navItems'

const shortLabel: Record<string, string> = {
  '/admin-dpd': 'Admin DPD',
  '/pengaturan': 'Akun',
  '/petunjuk': 'Panduan',
  '/anggota': 'Anggota',
}

export default function BottomNav() {
  const { profile } = useAuth()
  if (!profile) return null
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900 lg:hidden">
      {itemsForRole(profile.role).map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
              isActive ? 'text-navy dark:text-gold' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <Icon className="h-5 w-5" />
          {shortLabel[to] ?? label}
        </NavLink>
      ))}
    </nav>
  )
}
