import { NavLink } from 'react-router-dom'
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useDataCache } from '../context/DataCacheContext'
import { useUI } from '../context/UIContext'
import { itemsForRole } from './navItems'
import Logo from './Logo'

interface Props {
  mobileOpen: boolean
  onCloseMobile: () => void
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { profile } = useAuth()
  const { activeTiketCount } = useDataCache()
  if (!profile) return null
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {itemsForRole(profile.role).map(({ to, label, icon: Icon }) => {
        const showBadge = (to === '/helpdesk' || to === '/member-helpdesk') && activeTiketCount > 0
        return (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            title={collapsed ? (showBadge ? `${label} (${activeTiketCount} aktif)` : label) : undefined}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'font-semibold shadow-sm'
                  : 'text-teal-50/85 hover:bg-white/10 hover:text-white'
              } ${collapsed ? 'justify-center' : ''}`
            }
            style={({ isActive }) =>
              isActive
                ? {
                    backgroundColor: 'var(--accent-nav-active-bg)',
                    color: 'var(--accent-nav-active-text)',
                  }
                : undefined
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative shrink-0">
                  <Icon className="h-5 w-5" />
                  {collapsed && showBadge && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-[#08473F]">
                      {activeTiketCount > 99 ? '99+' : activeTiketCount}
                    </span>
                  )}
                </span>
                {!collapsed && <span className="flex-1 truncate">{label}</span>}
                {!collapsed && showBadge && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isActive ? 'bg-[#08473F] text-[#F7E9C4]' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {activeTiketCount > 99 ? '99+' : activeTiketCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}

export default function Sidebar({ mobileOpen, onCloseMobile }: Props) {
  const { sidebarCollapsed, toggleSidebar } = useUI()

  return (
    <>
      {/* Desktop: Sticky full-height sidebar */}
      <aside
        style={{
          backgroundImage: 'linear-gradient(to bottom, var(--accent-sidebar-from), var(--accent-sidebar-to))',
        }}
        className={`sticky top-0 hidden h-screen shrink-0 flex-col justify-between transition-all duration-200 lg:flex ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div
          className={`flex min-h-[4.5rem] shrink-0 items-center gap-3 border-b border-white/10 px-4 py-2.5 ${
            sidebarCollapsed ? 'justify-center' : ''
          }`}
        >
          <Logo size={40} className="!bg-[#F9F6F0]" />
          {!sidebarCollapsed && (
            <div className="min-w-0 leading-tight text-white">
              <div className="text-sm font-bold tracking-wide">HIMKI</div>
              <div className="mt-0.5 text-[10px] leading-snug text-[#F7E9C4]/90">
                Himpunan Industri Mebel dan Kerajinan Indonesia
              </div>
            </div>
          )}
        </div>

        <NavList collapsed={sidebarCollapsed} />

        <div className="shrink-0 border-t border-white/10 p-3">
          <button
            onClick={toggleSidebar}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-teal-50/85 transition hover:bg-white/10 hover:text-white ${
              sidebarCollapsed ? 'justify-center' : ''
            }`}
            aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {sidebarCollapsed ? (
              <ChevronsRight className="h-5 w-5" />
            ) : (
              <>
                <ChevronsLeft className="h-5 w-5" />
                <span>Ciutkan</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside
            style={{
              backgroundImage: 'linear-gradient(to bottom, var(--accent-sidebar-from), var(--accent-sidebar-to))',
            }}
            className="absolute inset-y-0 left-0 flex w-72 flex-col"
          >
            <div className="flex min-h-[4.5rem] shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <Logo size={40} className="!bg-[#F9F6F0]" />
                <div className="min-w-0 leading-tight text-white">
                  <div className="text-sm font-bold tracking-wide">HIMKI</div>
                  <div className="mt-0.5 text-[10px] leading-snug text-[#F7E9C4]/90">
                    Himpunan Industri Mebel dan Kerajinan Indonesia
                  </div>
                </div>
              </div>
              <button onClick={onCloseMobile} className="shrink-0 text-white" aria-label="Tutup menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavList collapsed={false} onNavigate={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  )
}
