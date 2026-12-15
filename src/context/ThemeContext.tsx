import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export type ThemeMode = 'auto' | 'dark' | 'light'

export type AccentThemeId = 'himki' | 'blue' | 'gold' | 'teal' | 'purple'

export interface AccentThemePalette {
  id: AccentThemeId
  name: string
  description: string
  swatch: string
  primary: string
  hover: string
  soft: string
  ring: string
  darkPrimary: string
  darkHover: string
  darkOnPrimary: string
  darkSoft: string
  darkRing: string
  sidebarFrom: string
  sidebarTo: string
  sidebarDarkFrom: string
  sidebarDarkTo: string
  navActiveBg: string
  navActiveText: string
}

export const ACCENT_THEMES: readonly AccentThemePalette[] = [
  {
    id: 'himki',
    name: 'Hijau HIMKI',
    description: 'Identitas resmi HIMKI bernuansa hijau zamrud & emas kriya',
    swatch: '#064E3B',
    primary: '#064E3B',
    hover: '#043D2E',
    soft: '#ECFDF5',
    ring: 'rgba(6, 78, 59, 0.26)',
    darkPrimary: '#D4A338',
    darkHover: '#E3BC5A',
    darkOnPrimary: '#08473F',
    darkSoft: 'rgba(45, 212, 191, 0.14)',
    darkRing: 'rgba(45, 212, 191, 0.28)',
    sidebarFrom: '#085A45',
    sidebarTo: '#064E3B',
    sidebarDarkFrom: '#0A2925',
    sidebarDarkTo: '#071C19',
    navActiveBg: '#D4A338',
    navActiveText: '#08473F',
  },
  {
    id: 'blue',
    name: 'Biru Korporat',
    description: 'Tegas, profesional, dan modern untuk presentasi eksekutif',
    swatch: '#1E3A8A',
    primary: '#1E3A8A',
    hover: '#172E6E',
    soft: '#EFF6FF',
    ring: 'rgba(30, 58, 138, 0.26)',
    darkPrimary: '#60A5FA',
    darkHover: '#93C5FD',
    darkOnPrimary: '#0F172A',
    darkSoft: 'rgba(96, 165, 250, 0.16)',
    darkRing: 'rgba(96, 165, 250, 0.30)',
    sidebarFrom: '#1E40AF',
    sidebarTo: '#172554',
    sidebarDarkFrom: '#132048',
    sidebarDarkTo: '#0B132B',
    navActiveBg: '#60A5FA',
    navActiveText: '#0F172A',
  },
  {
    id: 'gold',
    name: 'Emas Kriya',
    description: 'Hangat terinspirasi kayu jati & kerajinan nusantara',
    swatch: '#B45309',
    primary: '#B45309',
    hover: '#92400E',
    soft: '#FFFBEB',
    ring: 'rgba(180, 83, 9, 0.26)',
    darkPrimary: '#FBBF24',
    darkHover: '#FCD34D',
    darkOnPrimary: '#291504',
    darkSoft: 'rgba(251, 191, 36, 0.16)',
    darkRing: 'rgba(251, 191, 36, 0.30)',
    sidebarFrom: '#9A470A',
    sidebarTo: '#6B2F06',
    sidebarDarkFrom: '#3B210B',
    sidebarDarkTo: '#241306',
    navActiveBg: '#FBBF24',
    navActiveText: '#291504',
  },
  {
    id: 'teal',
    name: 'Teal Modern',
    description: 'Segar, seimbang, dan nyaman untuk operasional harian',
    swatch: '#0F766E',
    primary: '#0F766E',
    hover: '#115E59',
    soft: '#F0FDFA',
    ring: 'rgba(15, 118, 110, 0.26)',
    darkPrimary: '#2DD4BF',
    darkHover: '#5EEAD4',
    darkOnPrimary: '#042F2E',
    darkSoft: 'rgba(45, 212, 191, 0.16)',
    darkRing: 'rgba(45, 212, 191, 0.30)',
    sidebarFrom: '#0F766E',
    sidebarTo: '#115E59',
    sidebarDarkFrom: '#0B2F2D',
    sidebarDarkTo: '#071E1D',
    navActiveBg: '#2DD4BF',
    navActiveText: '#042F2E',
  },
  {
    id: 'purple',
    name: 'Ungu Elegan',
    description: 'Kreatif dan kontemporer, selaras dengan komunitas desain',
    swatch: '#4C1D95',
    primary: '#4C1D95',
    hover: '#3B1578',
    soft: '#F5F3FF',
    ring: 'rgba(76, 29, 149, 0.26)',
    darkPrimary: '#C4B5FD',
    darkHover: '#DDD6FE',
    darkOnPrimary: '#1E1038',
    darkSoft: 'rgba(196, 181, 253, 0.16)',
    darkRing: 'rgba(196, 181, 253, 0.30)',
    sidebarFrom: '#5B21B6',
    sidebarTo: '#3B0764',
    sidebarDarkFrom: '#261147',
    sidebarDarkTo: '#170A2E',
    navActiveBg: '#C4B5FD',
    navActiveText: '#1E1038',
  },
] as const

export function getAccentPalette(id: AccentThemeId): AccentThemePalette {
  return ACCENT_THEMES.find((t) => t.id === id) ?? ACCENT_THEMES[0]
}

interface ThemeContextValue {
  themeMode: ThemeMode
  isDark: boolean
  setThemeMode: (mode: ThemeMode) => void
  cycleThemeMode: () => void
  accentTheme: AccentThemeId
  accentPalette: AccentThemePalette
  setAccentTheme: (accent: AccentThemeId) => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

const THEME_KEY = 'himki_cms_theme'
const LEGACY_THEME_KEY = 'himki-theme'
const ACCENT_KEY = 'himki_cms_accent'

export function isNightTime(date = new Date()): boolean {
  const hour = date.getHours()
  return hour >= 18 || hour < 6
}

function getSystemPrefersDark(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

function readStoredMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_KEY) ?? localStorage.getItem(LEGACY_THEME_KEY)
    if (raw === 'dark' || raw === 'light' || raw === 'auto') return raw
  } catch {
    /* Abaikan bila storage diblokir */
  }
  return 'auto'
}

function writeStoredMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, mode)
  } catch {
    /* Abaikan bila storage diblokir */
  }
}

function readStoredAccent(): AccentThemeId {
  try {
    const raw = localStorage.getItem(ACCENT_KEY)
    if (raw && ACCENT_THEMES.some((t) => t.id === raw)) {
      return raw as AccentThemeId
    }
  } catch {
    /* Abaikan bila storage diblokir */
  }
  return 'himki'
}

function writeStoredAccent(accent: AccentThemeId): void {
  try {
    localStorage.setItem(ACCENT_KEY, accent)
  } catch {
    /* Abaikan bila storage diblokir */
  }
}

function applyAccentCssVars(palette: AccentThemePalette, isDark: boolean): void {
  const root = document.documentElement
  root.dataset.accent = palette.id
  root.style.setProperty('--accent-primary', isDark ? palette.darkPrimary : palette.primary)
  root.style.setProperty('--accent-hover', isDark ? palette.darkHover : palette.hover)
  root.style.setProperty('--accent-on-primary', isDark ? palette.darkOnPrimary : '#FFFFFF')
  root.style.setProperty('--accent-soft', isDark ? palette.darkSoft : palette.soft)
  root.style.setProperty('--accent-ring', isDark ? palette.darkRing : palette.ring)
  root.style.setProperty('--accent-brand', palette.primary)
  root.style.setProperty(
    '--accent-sidebar-from',
    isDark ? palette.sidebarDarkFrom : palette.sidebarFrom,
  )
  root.style.setProperty('--accent-sidebar-to', isDark ? palette.sidebarDarkTo : palette.sidebarTo)
  root.style.setProperty('--accent-nav-active-bg', palette.navActiveBg)
  root.style.setProperty('--accent-nav-active-text', palette.navActiveText)
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readStoredMode)
  const [accentTheme, setAccentThemeState] = useState<AccentThemeId>(readStoredAccent)
  const [autoDark, setAutoDark] = useState<boolean>(() => isNightTime() || getSystemPrefersDark())

  // Cek berkala setiap menit untuk perpindahan otomatis 18:00 <-> 06:00 & perubahan tema sistem
  useEffect(() => {
    if (themeMode !== 'auto') return
    const syncAuto = () => setAutoDark(isNightTime() || getSystemPrefersDark())
    syncAuto()
    const timer = window.setInterval(syncAuto, 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncAuto()
    }
    const mq =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null
    document.addEventListener('visibilitychange', onVisible)
    mq?.addEventListener?.('change', syncAuto)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      mq?.removeEventListener?.('change', syncAuto)
    }
  }, [themeMode])

  const isDark = themeMode === 'dark' || (themeMode === 'auto' && autoDark)
  const accentPalette = useMemo(() => getAccentPalette(accentTheme), [accentTheme])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    applyAccentCssVars(accentPalette, isDark)
  }, [isDark, accentPalette])

  useEffect(() => {
    writeStoredMode(themeMode)
  }, [themeMode])

  useEffect(() => {
    writeStoredAccent(accentTheme)
  }, [accentTheme])

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode)
  }, [])

  const setAccentTheme = useCallback((accent: AccentThemeId) => {
    setAccentThemeState(accent)
  }, [])

  // Siklus klik (dipertahankan untuk kompatibilitas UIContext)
  const cycleThemeMode = useCallback(() => {
    setThemeModeState((prev) => (prev === 'auto' ? 'dark' : prev === 'dark' ? 'light' : 'auto'))
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeMode,
      isDark,
      setThemeMode,
      cycleThemeMode,
      accentTheme,
      accentPalette,
      setAccentTheme,
    }),
    [themeMode, isDark, setThemeMode, cycleThemeMode, accentTheme, accentPalette, setAccentTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme harus dipakai di dalam ThemeProvider')
  return ctx
}
