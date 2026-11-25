import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

interface UIContextValue {
  dark: boolean
  toggleDark: () => void
  privacy: boolean
  togglePrivacy: () => void
  sidebarCollapsed: boolean
  toggleSidebar: () => void
}

const UIContext = createContext<UIContextValue | undefined>(undefined)

const THEME_KEY = 'himki-theme'
const SIDEBAR_KEY = 'himki-sidebar-collapsed'

export function UIProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState<boolean>(() => localStorage.getItem(THEME_KEY) === 'dark')
  const [privacy, setPrivacy] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem(SIDEBAR_KEY) === '1',
  )

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    document.body.classList.toggle('privacy-on', privacy)
  }, [privacy])

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, sidebarCollapsed ? '1' : '0')
  }, [sidebarCollapsed])

  const toggleDark = useCallback(() => setDark((v) => !v), [])
  const togglePrivacy = useCallback(() => setPrivacy((v) => !v), [])
  const toggleSidebar = useCallback(() => setSidebarCollapsed((v) => !v), [])

  const value = useMemo(
    () => ({ dark, toggleDark, privacy, togglePrivacy, sidebarCollapsed, toggleSidebar }),
    [dark, toggleDark, privacy, togglePrivacy, sidebarCollapsed, toggleSidebar],
  )
  return <UIContext.Provider value={value}>{children}</UIContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUI(): UIContextValue {
  const ctx = useContext(UIContext)
  if (!ctx) throw new Error('useUI harus dipakai di dalam UIProvider')
  return ctx
}
