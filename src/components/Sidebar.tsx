import { NavLink } from 'react-router-dom'
import { ChevronsLeft, ChevronsRight, LogOut, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { itemsForRole } from './navItems'
import Logo from './Logo'

interface Props {
  mobileOpen: boolean
  onCloseMobile: () => void
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { profile } = useAuth()
  if (!profile) return null
  return (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {itemsForRole(profile.role).map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          title={collapsed ? label : undefined}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'bg-gold text-navy-900 shadow'
                : 'text-navy-100 hover:bg-white/10 hover:text-white'
            } ${collapsed ? 'justify-center' : ''}`
          }
        >
          <Icon className="h-5 w-5 shrink-0" />
          {!collapsed && <span className="truncate">{label}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

export default function Sidebar({ mobileOpen, onCloseMobile }: Props) {
  const { sidebarCollapsed, toggleSidebar } = useUI()
  const { signOut } = useAuth()

  return (
    <>
      {/* Desktop */}
      <aside
        className={`hidden shrink-0 flex-col bg-navy transition-all duration-200 dark:bg-navy-900 lg:flex ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className={`flex min-h-[4.5rem] items-center gap-3 border-b border-white/10 px-4 py-2.5 ${sidebarCollapsed ? 'justify-center' : ''}`}>
          <Logo size={40} />
          {!sidebarCollapsed && (
            <div className="min-w-0 leading-tight text-white">
              <div className="text-sm font-bold tracking-wide">HIMKI</div>
              <div className="mt-0.5 text-[10px] leading-snug text-gold-200/90">
                Himpunan Industri Mebel dan Kerajinan Indonesia
              </div>
            </div>
          )}
        </div>
        <NavList collapsed={sidebarCollapsed} />
        <div className="space-y-1 border-t border-white/10 p-3">
          <button
            onClick={toggleSidebar}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-navy-100 hover:bg-white/10 ${sidebarCollapsed ? 'justify-center' : ''}`}
            aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {sidebarCollapsed ? <ChevronsRight className="h-5 w-5" /> : <><ChevronsLeft className="h-5 w-5" /><span>Ciutkan</span></>}
          </button>
          <button
            onClick={() => void signOut()}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-navy-100 hover:bg-white/10 ${sidebarCollapsed ? 'justify-center' : ''}`}
          >
            <LogOut className="h-5 w-5" />
            {!sidebarCollapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-navy dark:bg-navy-900">
            <div className="flex min-h-[4.5rem] items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <Logo size={40} />
                <div className="min-w-0 leading-tight text-white">
                  <div className="text-sm font-bold tracking-wide">HIMKI</div>
                  <div className="mt-0.5 text-[10px] leading-snug text-gold-200/90">
                    Himpunan Industri Mebel dan Kerajinan Indonesia
                  </div>
                </div>
              </div>
              <button onClick={onCloseMobile} className="shrink-0 text-white" aria-label="Tutup menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavList collapsed={false} onNavigate={onCloseMobile} />
            <div className="border-t border-white/10 p-3">
              <button
                onClick={() => void signOut()}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-navy-100 hover:bg-white/10"
              >
                <LogOut className="h-5 w-5" />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
