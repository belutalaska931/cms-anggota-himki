import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import Logo from '../components/Logo'

export default function LoginPage() {
  const { session, profile, signIn, loading } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!loading && session && profile) {
    const target =
      profile.role === 'member'
        ? '/my-company'
        : from === '/my-company' || from === '/activate-member'
          ? '/dashboard'
          : from
    return <Navigate to={target} replace />
  }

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
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Panel Kiri: Visual Branding Eksekutif */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B5E54] via-[#095249] to-[#08473F] p-12 text-white lg:flex">
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="himki-login-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M0 16 Q8 8 16 16 T32 16" fill="none" stroke="white" strokeWidth="1" />
              <path d="M16 0 Q24 8 16 16 T16 32" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#himki-login-grid)" />
        </svg>
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-teal-300/10 blur-3xl" />

        <div className="relative flex flex-1 flex-col items-center justify-center text-center">
          <Logo size={92} className="!bg-[#F9F6F0] rounded-2xl p-2 shadow-xl ring-4 ring-white/15" />
          <h1 className="mt-6 text-4xl font-extrabold tracking-[0.22em] text-white">HIMKI</h1>
          <p className="mt-2 text-sm font-medium text-gold-200">
            Himpunan Industri Mebel dan Kerajinan Indonesia
          </p>
          <p className="mt-1 text-sm italic text-white/80">
            Indonesia Furniture and Craft Industry Association
          </p>
        </div>

        <div className="relative border-t border-white/15 pt-6 text-center">
          <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-gold" />
          <p className="text-sm font-medium tracking-wide text-white/95">
            &ldquo;Memperkuat Daya Saing Industri Mebel dan Kerajinan Indonesia&rdquo;
          </p>
        </div>
      </div>

      {/* Panel Kanan: Form Login Pengurus */}
      <div className="flex items-center justify-center bg-[#F7F8F6] px-6 py-10 dark:bg-[#0D1917] sm:px-12">
        <div className="w-full max-w-md">
          <div className="mb-6">
            <Logo size={56} className="!bg-[#F9F6F0] rounded-2xl p-1.5 shadow-md ring-1 ring-slate-200 dark:ring-[#1F3834]" />
          </div>

          <h2 className="text-2xl font-extrabold leading-snug tracking-tight text-navy dark:text-white sm:text-3xl">
            <span className="block">Selamat Datang</span>
            <span className="block">di Portal Keanggotaan HIMKI</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Sistem Informasi Database Terpadu Pengurus Pusat (DPP) dan 18 Dewan Pengurus Daerah (DPD) HIMKI.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void onSubmit(e)} className="mt-7 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-base pl-10"
                  placeholder="admin@himki.id"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-base pl-10 pr-10"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label="Tampilkan password"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D6E62] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#095249] focus:outline-none focus:ring-2 focus:ring-[#D4A338]/60 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#D4A338] dark:text-[#08473F] dark:hover:bg-[#E3BC5A]"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Memproses…' : 'Masuk'}
            </button>
          </form>

          <p className="mt-7 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Perlu Bantuan Akses? Hubungi Sekretariat DPP HIMKI (
            <a href="mailto:info@himki.id" className="font-semibold text-navy hover:underline dark:text-gold">
              info@himki.id
            </a>
            )
          </p>

          {/* Footer Aktivasi Akun Anggota & Verifikasi KTA Publik */}
          <div className="mt-6 grid gap-2.5 border-t border-slate-200/80 pt-5 sm:grid-cols-2 dark:border-[#1F3834]">
            <Link
              to="/activate-member"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4A338]/50 bg-[#FCF7E8] px-3 py-2.5 text-center text-xs font-semibold text-[#7E5918] shadow-sm transition hover:bg-[#F7E9C4] dark:border-[#D4A338]/40 dark:bg-[#D4A338]/15 dark:text-[#EED48E] dark:hover:bg-[#D4A338]/25"
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" />
              <span>Anggota HIMKI? Aktivasi Akun Perusahaan</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
            <Link
              to="/verify"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0D6E62]/25 bg-white px-3 py-2.5 text-center text-xs font-semibold text-[#0D6E62] shadow-sm transition hover:border-[#0D6E62]/50 hover:bg-teal-50/70 dark:border-[#2DD4BF]/30 dark:bg-[#132421] dark:text-[#2DD4BF] dark:hover:bg-[#1F3834]"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0D6E62] dark:text-[#2DD4BF]" />
              <span>Verifikasi KTA Anggota</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
