import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { clearAllDataCaches } from './DataCacheContext'
import { setAuditActorCache } from '../utils/auditLogger'
import type { Profile } from '../types'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  profileError: string | null
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  updateLocalProfile: (patch: Partial<Profile>) => void
  refreshProfile: () => Promise<Profile | null>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

async function fetchProfile(userId: string): Promise<{ profile: Profile | null; error: string | null }> {
  const full = await supabase
    .from('profiles')
    .select('id, full_name, role, dpd_id, avatar_url, dpd:dpd_id ( id, name )')
    .eq('id', userId)
    .single()

  const { data, error } = !full.error
    ? full
    : await supabase
        .from('profiles')
        .select('id, full_name, role, dpd_id, dpd:dpd_id ( id, name )')
        .eq('id', userId)
        .single()

  if (error || !data) {
    return { profile: null, error: error?.message ?? 'Profil pengguna tidak ditemukan.' }
  }
  const row = data as unknown as Omit<Profile, 'dpd'> & { dpd: Profile['dpd'] | Profile['dpd'][] }
  const dpd = Array.isArray(row.dpd) ? (row.dpd[0] ?? null) : row.dpd
  return { profile: { ...row, dpd }, error: null }
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Email atau password salah.'
  if (m.includes('email not confirmed')) return 'Email belum dikonfirmasi.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.'
  if (m.includes('too many') || m.includes('rate limit')) return 'Terlalu banyak percobaan. Coba lagi beberapa saat.'
  return message
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState<string | null>(null)

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setAuditActorCache(null)
      setProfile(null)
      setProfileError(null)
      return
    }
    const res = await fetchProfile(s.user.id)
    setProfile(res.profile)
    setProfileError(res.error)
    setAuditActorCache(
      res.profile
        ? {
            userId: s.user.id,
            email: s.user.email ?? res.profile.email ?? null,
            fullName: res.profile.full_name,
            role: res.profile.role,
          }
        : null,
    )
  }, [])

  useEffect(() => {
    let active = true
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return
        setSession(data.session)
        await loadProfile(data.session)
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false)
      })

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return
      setSession(s)
      // Hindari panggilan supabase langsung di dalam callback (potensi deadlock)
      setTimeout(() => {
        if (active) void loadProfile(s)
      }, 0)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) return translateAuthError(error.message)
        setSession(data.session)
        await loadProfile(data.session)
        return null
      } catch (e) {
        return translateAuthError(e instanceof Error ? e.message : 'Terjadi kesalahan.')
      }
    },
    [loadProfile],
  )

  const signOut = useCallback(async () => {
    setAuditActorCache(null)
    clearAllDataCaches()
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }, [])

  const updateLocalProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => (prev ? { ...prev, ...patch } : prev))
  }, [])

  const refreshProfile = useCallback(async (): Promise<Profile | null> => {
    const { data } = await supabase.auth.getSession()
    const currentSession = data.session
    setSession(currentSession)
    if (!currentSession) {
      setProfile(null)
      setProfileError(null)
      return null
    }
    const res = await fetchProfile(currentSession.user.id)
    setProfile(res.profile)
    setProfileError(res.error)
    return res.profile
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      profileError,
      signIn,
      signOut,
      updateLocalProfile,
      refreshProfile,
    }),
    [session, profile, loading, profileError, signIn, signOut, updateLocalProfile, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}
