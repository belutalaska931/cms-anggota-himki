import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useDataCache } from '../context/DataCacheContext'
import { itemsForRole } from './navItems'

const shortLabel: Record<string, string> = {
  '/dpd-governance': '18 DPD',
  '/helpdesk': 'Helpdesk',
  '/admin-dpd': 'Admin DPD',
  '/petunjuk': 'Panduan',
  '/anggota': 'Anggota',
  '/youth': 'Youth',
  '/my-company': 'Perusahaan',
  '/member-helpdesk': 'Advokasi',
  '/help': 'Panduan',
}

export default function BottomNav() {
  const { profile } = useAuth()
  const { activeTiketCount } = useDataCache()
  if (!profile) return null
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-[#1F3834] dark:bg-[#132421] lg:hidden">
      {itemsForRole(profile.role).map(({ to, label, icon: Icon }) => {
        const showBadge = (to === '/helpdesk' || to === '/member-helpdesk') && activeTiketCount > 0
        return (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative flex min-w-[54px] flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[10px] font-medium whitespace-nowrap ${
                isActive ? 'font-semibold' : 'text-slate-500 dark:text-slate-400'
              }`
            }
            style={({ isActive }) => (isActive ? { color: 'var(--accent-primary)' } : undefined)}
          >
            <span className="relative">
              <Icon className="h-5 w-5" />
              {showBadge && (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {activeTiketCount > 9 ? '9+' : activeTiketCount}
                </span>
              )}
            </span>
            {to === '/dpd-governance' && profile.role === 'admin_dpd' ? 'DPD Saya' : (shortLabel[to] ?? label)}
          </NavLink>
        )
      })}
    </nav>
  )
}
