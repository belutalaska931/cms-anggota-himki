import { Eye, EyeOff, Menu, Moon, Sun } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'

export default function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { profile } = useAuth()
  const { dark, toggleDark, privacy, togglePrivacy } = useUI()

  const roleLabel = profile?.role === 'superadmin_dpp' ? 'Superadmin DPP' : `Admin DPD${profile?.dpd?.name ? ` · ${profile.dpd.name}` : ''}`
  const badgeClass =
    profile?.role === 'superadmin_dpp'
      ? 'bg-gold-100 text-gold-700 dark:bg-gold/20 dark:text-gold-200'
      : 'bg-navy-100 text-navy dark:bg-navy-500/30 dark:text-navy-100'

  const iconBtn =
    'rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <button className={`${iconBtn} lg:hidden`} onClick={onOpenMenu} aria-label="Buka menu">
        <Menu className="h-5 w-5" />
      </button>
      <div className="hidden lg:block" />

      <div className="flex items-center gap-2">
        <button
          onClick={togglePrivacy}
          aria-pressed={privacy}
          title="Privacy Mode: samarkan nomor telepon & email"
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            privacy
              ? 'bg-gold text-navy-900'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          {privacy ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          <span className="hidden sm:inline">Privacy Mode</span>
        </button>
        <button onClick={toggleDark} className={iconBtn} aria-label="Toggle dark mode">
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
        <div className="ml-2 flex items-center gap-3 border-l border-slate-200 pl-4 dark:border-slate-700">
          <div className="hidden text-right leading-tight sm:block">
            <div className="text-sm font-semibold">{profile?.full_name}</div>
            <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
              {roleLabel}
            </span>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-sm font-bold text-white dark:bg-gold dark:text-navy-900">
            {profile?.full_name?.charAt(0).toUpperCase() ?? '?'}
          </div>
        </div>
      </div>
    </header>
  )
}
