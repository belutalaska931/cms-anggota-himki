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
  border: string
  ring: string
  darkPrimary: string
  darkHover: string
  darkOnPrimary: string
  darkSoft: string
  darkBorder: string
  darkText: string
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
    border: 'rgba(6, 78, 59, 0.28)',
    ring: 'rgba(6, 78, 59, 0.26)',
    darkPrimary: '#34D399',
    darkHover: '#6EE7B7',
    darkOnPrimary: '#052E16',
    darkSoft: 'rgba(52, 211, 153, 0.14)',
    darkBorder: 'rgba(52, 211, 153, 0.34)',
    darkText: '#34D399',
    darkRing: 'rgba(52, 211, 153, 0.30)',
    sidebarFrom: '#085A45',
    sidebarTo: '#064E3B',
    sidebarDarkFrom: '#0F1D1A',
    sidebarDarkTo: '#0B1214',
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
    border: 'rgba(30, 58, 138, 0.28)',
    ring: 'rgba(30, 58, 138, 0.26)',
    darkPrimary: '#60A5FA',
    darkHover: '#93C5FD',
    darkOnPrimary: '#0F172A',
    darkSoft: 'rgba(96, 165, 250, 0.15)',
    darkBorder: 'rgba(96, 165, 250, 0.36)',
    darkText: '#60A5FA',
    darkRing: 'rgba(96, 165, 250, 0.30)',
    sidebarFrom: '#1E40AF',
    sidebarTo: '#172554',
    sidebarDarkFrom: '#131D35',
    sidebarDarkTo: '#0C1222',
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
    border: 'rgba(180, 83, 9, 0.28)',
    ring: 'rgba(180, 83, 9, 0.26)',
    darkPrimary: '#FBBF24',
    darkHover: '#FCD34D',
    darkOnPrimary: '#291504',
    darkSoft: 'rgba(251, 191, 36, 0.15)',
    darkBorder: 'rgba(251, 191, 36, 0.36)',
    darkText: '#FBBF24',
    darkRing: 'rgba(251, 191, 36, 0.30)',
    sidebarFrom: '#9A470A',
    sidebarTo: '#6B2F06',
    sidebarDarkFrom: '#261B0D',
    sidebarDarkTo: '#16110A',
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
    border: 'rgba(15, 118, 110, 0.28)',
    ring: 'rgba(15, 118, 110, 0.26)',
    darkPrimary: '#2DD4BF',
    darkHover: '#5EEAD4',
    darkOnPrimary: '#042F2E',
    darkSoft: 'rgba(45, 212, 191, 0.15)',
    darkBorder: 'rgba(45, 212, 191, 0.36)',
    darkText: '#2DD4BF',
    darkRing: 'rgba(45, 212, 191, 0.30)',
    sidebarFrom: '#0F766E',
    sidebarTo: '#115E59',
    sidebarDarkFrom: '#0E2426',
    sidebarDarkTo: '#091519',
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
    border: 'rgba(76, 29, 149, 0.28)',
    ring: 'rgba(76, 29, 149, 0.26)',
    darkPrimary: '#C084FC',
    darkHover: '#D8B4FE',
    darkOnPrimary: '#1E1038',
    darkSoft: 'rgba(192, 132, 252, 0.15)',
    darkBorder: 'rgba(192, 132, 252, 0.36)',
    darkText: '#C084FC',
    darkRing: 'rgba(192, 132, 252, 0.30)',
    sidebarFrom: '#5B21B6',
    sidebarTo: '#3B0764',
    sidebarDarkFrom: '#1E1433',
    sidebarDarkTo: '#120D1F',
    navActiveBg: '#C084FC',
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

/** Murni berbasis jam lokal perangkat: Gelap pukul 18.00–05.59, Terang pukul 06.00–17.59. */
export function isNightTime(date = new Date()): boolean {
  const hour = date.getHours()
  return hour >= 18 || hour < 6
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

function applyThemeCssVars(palette: AccentThemePalette, isDark: boolean): void {
  const root = document.documentElement
  root.dataset.accent = palette.id

  // Permukaan netral (adaptif tanpa nuansa hijau keras di Dark Mode)
  root.style.setProperty('--surface-bg', isDark ? '#0B0F17' : '#F7F8F6')
  root.style.setProperty('--surface-card', isDark ? '#111827' : '#FFFFFF')
  root.style.setProperty(
    '--surface-card-translucent',
    isDark ? 'rgba(17, 24, 39, 0.92)' : 'rgba(255, 255, 255, 0.90)',
  )
  root.style.setProperty('--surface-subtle', isDark ? '#182132' : '#F1F5F9')
  root.style.setProperty('--surface-hover', isDark ? '#1E293B' : '#F1F5F9')
  root.style.setProperty('--surface-border', isDark ? '#1F2937' : '#E2E8F0')

  // Warna aksen dinamis
  root.style.setProperty('--accent-primary', isDark ? palette.darkPrimary : palette.primary)
  root.style.setProperty('--accent-hover', isDark ? palette.darkHover : palette.hover)
  root.style.setProperty('--accent-on-primary', isDark ? palette.darkOnPrimary : '#FFFFFF')
  root.style.setProperty('--accent-soft', isDark ? palette.darkSoft : palette.soft)
  root.style.setProperty('--accent-border', isDark ? palette.darkBorder : palette.border)
  root.style.setProperty('--accent-text', isDark ? palette.darkText : palette.primary)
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
  const [nightNow, setNightNow] = useState<boolean>(() => isNightTime())

  // Cek berkala setiap menit agar mode 'auto' murni mengikuti jam lokal (06.00–17.59 Terang, 18.00–05.59 Gelap)
  useEffect(() => {
    if (themeMode !== 'auto') return
    const syncClock = () => setNightNow(isNightTime())
    syncClock()
    const timer = window.setInterval(syncClock, 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncClock()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [themeMode])

  const isDark = themeMode === 'dark' || (themeMode === 'auto' && nightNow)
  const accentPalette = useMemo(() => getAccentPalette(accentTheme), [accentTheme])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    applyThemeCssVars(accentPalette, isDark)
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
