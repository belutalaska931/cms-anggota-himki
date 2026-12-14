import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export type ThemeMode = 'auto' | 'dark' | 'light'

interface ThemeContextValue {
  themeMode: ThemeMode
  isDark: boolean
  setThemeMode: (mode: ThemeMode) => void
  cycleThemeMode: () => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

const THEME_KEY = 'himki_cms_theme'
const LEGACY_THEME_KEY = 'himki-theme'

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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readStoredMode)
  const [nightNow, setNightNow] = useState<boolean>(() => isNightTime())

  // Cek berkala setiap menit untuk perpindahan otomatis 18:00 <-> 06:00 pada mode 'auto'
  useEffect(() => {
    if (themeMode !== 'auto') return
    const syncTime = () => setNightNow(isNightTime())
    syncTime()
    const timer = window.setInterval(syncTime, 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncTime()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [themeMode])

  const isDark = themeMode === 'dark' || (themeMode === 'auto' && nightNow)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
  }, [isDark])

  useEffect(() => {
    writeStoredMode(themeMode)
  }, [themeMode])

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode)
  }, [])

  // Siklus klik: Auto -> Gelap -> Terang -> Auto
  const cycleThemeMode = useCallback(() => {
    setThemeModeState((prev) => (prev === 'auto' ? 'dark' : prev === 'dark' ? 'light' : 'auto'))
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({ themeMode, isDark, setThemeMode, cycleThemeMode }),
    [themeMode, isDark, setThemeMode, cycleThemeMode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme harus dipakai di dalam ThemeProvider')
  return ctx
}
