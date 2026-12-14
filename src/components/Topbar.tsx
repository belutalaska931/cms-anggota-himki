import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, ChevronDown, Eye, EyeOff, LogOut, Menu, Moon, Settings, Sun, SunMoon, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useUI } from '../context/UIContext'
import { ROLE_LABELS } from '../types'

export default function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { profile, signOut } = useAuth()
  const { themeMode, isDark, cycleThemeMode } = useTheme()
  const { privacy, togglePrivacy } = useUI()
  const navigate = useNavigate()

  const [menuOpen, setMenuOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setAvatarFailed(false)
  }, [profile?.avatar_url])

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const isMember = profile?.role === 'member'

  const roleLabel =
    profile?.role === 'superadmin_dpp'
      ? ROLE_LABELS.superadmin_dpp
      : profile?.role === 'admin_pusat'
        ? ROLE_LABELS.admin_pusat
        : profile?.role === 'member'
          ? `${ROLE_LABELS.member}${profile?.dpd?.name ? ` · ${profile.dpd.name}` : ''}`
          : `${ROLE_LABELS.admin_dpd}${profile?.dpd?.name ? ` · ${profile.dpd.name}` : ''}`

  const badgeClass =
    profile?.role === 'superadmin_dpp' || profile?.role === 'admin_pusat'
      ? 'border border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-[#2DD4BF]'
      : profile?.role === 'member'
        ? 'border border-[#D4A338]/40 bg-[#FCF7E8] text-[#7E5918] dark:border-[#D4A338]/30 dark:bg-[#D4A338]/15 dark:text-[#EED48E]'
        : 'border border-amber-200 bg-amber-50 text-amber-900 dark:border-[#D4A338]/30 dark:bg-[#D4A338]/15 dark:text-[#EED48E]'

  const iconBtn =
    'rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1F3834]'

  const showAvatarImg = Boolean(profile?.avatar_url && !avatarFailed)

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/90 bg-white/90 px-4 backdrop-blur dark:border-[#1F3834] dark:bg-[#132421]/90">
      <button className={`${iconBtn} lg:hidden`} onClick={onOpenMenu} aria-label="Buka menu">
        <Menu className="h-5 w-5" />
      </button>
      <div className="hidden lg:block" />

      <div className="flex items-center gap-2">
        {!isMember && (
          <button
            onClick={togglePrivacy}
            aria-pressed={privacy}
            title="Privacy Mode: samarkan nomor telepon & email"
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              privacy
                ? 'bg-[#D4A338] text-[#08473F] shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1F3834]'
            }`}
          >
            {privacy ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span className="hidden sm:inline">Privacy Mode</span>
          </button>
        )}

        <button
          type="button"
          onClick={cycleThemeMode}
          title={
            themeMode === 'auto'
              ? `Mode Tema: Otomatis (${isDark ? 'Gelap 18:00–05:59' : 'Terang 06:00–17:59'}) — klik untuk Gelap`
              : themeMode === 'dark'
                ? 'Mode Tema: Gelap — klik untuk Terang'
                : 'Mode Tema: Terang — klik untuk Otomatis'
          }
          aria-label={`Ubah tema (saat ini: ${themeMode === 'auto' ? 'Auto' : themeMode === 'dark' ? 'Gelap' : 'Terang'})`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-[#1F3834] dark:bg-[#0D1917]/80 dark:text-slate-200 dark:hover:bg-[#1F3834]"
        >
          {themeMode === 'auto' ? (
            <>
              <SunMoon className="h-4 w-4 text-[#0D6E62] dark:text-[#D4A338]" />
              <span className="hidden sm:inline">Auto</span>
            </>
          ) : themeMode === 'dark' ? (
            <>
              <Moon className="h-4 w-4 text-[#D4A338]" />
              <span className="hidden sm:inline">Gelap</span>
            </>
          ) : (
            <>
              <Sun className="h-4 w-4 text-amber-500" />
              <span className="hidden sm:inline">Terang</span>
            </>
          )}
        </button>

        {/* User Profile Dropdown */}
        <div ref={dropdownRef} className="relative ml-2 border-l border-slate-200 pl-3 dark:border-[#1F3834]">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition hover:bg-slate-100/80 focus:outline-none focus:ring-2 focus:ring-[#0D6E62]/30 dark:hover:bg-[#1F3834]/70"
          >
            <div className="hidden text-right leading-tight sm:block">
              <div className="text-sm font-semibold text-slate-800 dark:text-white">{profile?.full_name}</div>
              <span className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                {roleLabel}
              </span>
            </div>

            {showAvatarImg ? (
              <img
                src={profile?.avatar_url ?? ''}
                alt={profile?.full_name ?? 'Avatar'}
                onError={() => setAvatarFailed(true)}
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-[#0D6E62]/20 dark:ring-[#2DD4BF]/30"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0D6E62] text-sm font-bold text-white dark:bg-[#D4A338] dark:text-[#08473F]">
                {profile?.full_name?.charAt(0).toUpperCase() ?? '?'}
              </div>
            )}

            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-60 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-[#1F3834] dark:bg-[#132421]"
            >
              {/* Info ringkas pada layar kecil */}
              <div className="border-b border-slate-100 px-3 py-2 dark:border-[#1F3834] sm:hidden">
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {profile?.full_name}
                </div>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                  {roleLabel}
                </span>
              </div>

              {isMember ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false)
                    navigate('/my-company')
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1F3834]"
                >
                  <Building2 className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                  Profil Perusahaan &amp; KTA
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate('/profil')
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1F3834]"
                  >
                    <User className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                    Profil Saya
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate('/pengaturan')
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1F3834]"
                  >
                    <Settings className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                    Pengaturan
                  </button>
                </>
              )}

              <div className="my-1.5 border-t border-slate-100 dark:border-[#1F3834]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  void signOut()
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
