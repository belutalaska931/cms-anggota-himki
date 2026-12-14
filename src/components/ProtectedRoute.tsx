import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../types'

interface Props {
  allowedRoles?: UserRole[]
}

export function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] dark:bg-[#0D1917]">
      <Loader2 className="h-8 w-8 animate-spin text-gold" />
    </div>
  )
}

export default function ProtectedRoute({ allowedRoles }: Props) {
  const { session, profile, loading, profileError, signOut } = useAuth()
  const location = useLocation()

  if (loading) return <FullScreenLoader />
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="card max-w-md p-6 text-center">
          <h1 className="text-lg font-semibold">Profil tidak ditemukan</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Akun Anda belum memiliki profil di sistem. Hubungi DPP.
            {profileError ? ` (${profileError})` : ''}
          </p>
          <button className="btn-primary mt-4" onClick={() => void signOut()}>
            Keluar
          </button>
        </div>
      </div>
    )
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return <Navigate to={profile.role === 'member' ? '/my-company' : '/dashboard'} replace />
  }
  return <Outlet />
}
