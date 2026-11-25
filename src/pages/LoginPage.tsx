import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import Logo from '../components/Logo'

export default function LoginPage() {
  const { session, signIn, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!loading && session) return <Navigate to={from} replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!isSupabaseConfigured) {
      setError('Konfigurasi Supabase belum diatur (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).')
      return
    }
    setSubmitting(true)
    const err = await signIn(email.trim(), password)
    setSubmitting(false)
    if (err) setError(err)
    else navigate(from, { replace: true })
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy p-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/10" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-3">
          <Logo size={44} />
          <div className="leading-tight">
            <div className="text-lg font-bold">DPP HIMKI</div>
            <div className="text-xs text-gold-200">Himpunan Industri Mebel dan Kerajinan Indonesia</div>
          </div>
        </div>
        <div className="relative">
          <h1 className="text-4xl font-bold leading-tight">
            Sistem Informasi <span className="text-gold">Keanggotaan Nasional</span>
          </h1>
          <p className="mt-4 max-w-md text-navy-100">
            Kelola database anggota DPP dan DPD HIMKI secara terpusat, aman, dan terpercaya.
          </p>
        </div>
        <div className="relative text-xs text-navy-200">© 2026 DPP HIMKI</div>
      </div>

      <div className="flex items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo size={40} />
            <div className="font-bold text-navy dark:text-white">CMS Anggota DPP HIMKI</div>
          </div>
          <h2 className="text-2xl font-bold text-navy dark:text-white">Masuk ke akun Anda</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Akses hanya untuk Superadmin DPP dan Admin DPD yang terdaftar.
          </p>

          {error && (
            <div role="alert" className="mt-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="email" type="email" required autoComplete="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} className="input-base pl-10" placeholder="nama@himki.or.id" />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="password" type={showPw ? 'text' : 'password'} required autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)} className="input-base pl-10 pr-10" placeholder="••••••••" />
                <button type="button" onClick={() => setShowPw((v) => !v)} aria-label="Tampilkan password"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Memproses…' : 'Masuk'}
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Lupa password atau belum punya akun? Hubungi Superadmin DPP.
          </p>
        </div>
      </div>
    </div>
  )
}
