import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useTheme } from './ThemeContext'

interface UIContextValue {
  dark: boolean
  toggleDark: () => void
  privacy: boolean
  togglePrivacy: () => void
  sidebarCollapsed: boolean
  toggleSidebar: () => void
}

const UIContext = createContext<UIContextValue | undefined>(undefined)

// Hanya preferensi antarmuka (UI) yang disimpan di localStorage — tidak ada data sensitif anggota/akun.
const PRIVACY_KEY = 'himki_cms_privacy'
const SIDEBAR_KEY = 'himki_cms_sidebar_collapsed'

function safeGet(key: string, legacyKey?: string): string | null {
  try {
    return localStorage.getItem(key) ?? (legacyKey ? localStorage.getItem(legacyKey) : null)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* Abaikan jika browser memblokir storage */
  }
}

export function UIProvider({ children }: { children: ReactNode }) {
  const { isDark, cycleThemeMode } = useTheme()
  const [privacy, setPrivacy] = useState<boolean>(() => safeGet(PRIVACY_KEY) === '1')
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => safeGet(SIDEBAR_KEY, 'himki-sidebar-collapsed') === '1',
  )

  useEffect(() => {
    document.body.classList.toggle('privacy-on', privacy)
    safeSet(PRIVACY_KEY, privacy ? '1' : '0')
  }, [privacy])

  useEffect(() => {
    safeSet(SIDEBAR_KEY, sidebarCollapsed ? '1' : '0')
  }, [sidebarCollapsed])

  const togglePrivacy = useCallback(() => setPrivacy((v) => !v), [])
  const toggleSidebar = useCallback(() => setSidebarCollapsed((v) => !v), [])

  const value = useMemo(
    () => ({
      dark: isDark,
      toggleDark: cycleThemeMode,
      privacy,
      togglePrivacy,
      sidebarCollapsed,
      toggleSidebar,
    }),
    [isDark, cycleThemeMode, privacy, togglePrivacy, sidebarCollapsed, toggleSidebar],
  )
  return <UIContext.Provider value={value}>{children}</UIContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUI(): UIContextValue {
  const ctx = useContext(UIContext)
  if (!ctx) throw new Error('useUI harus dipakai di dalam UIProvider')
  return ctx
}
