import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { formatCompanyName } from '../lib/formatCompany'
import { lookupPublicKta } from '../lib/verifyKta'
import type { PublicVerifyResult } from '../lib/verifyKta'
import Logo from '../components/Logo'

export default function LoginPage() {
  const { session, signIn, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/dashboard'

  const [tab, setTab] = useState<'login' | 'verify'>('login')

  // State Login Pengurus
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // State Verifikasi KTA Publik
  const [ktaQuery, setKtaQuery] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verifyChecked, setVerifyChecked] = useState(false)
  const [verifyResult, setVerifyResult] = useState<PublicVerifyResult | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  if (!loading && session) return <Navigate to={from} replace />

  const onSubmitLogin = async (e: FormEvent) => {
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

  const onSubmitVerify = async (e: FormEvent) => {
    e.preventDefault()
    const clean = ktaQuery.trim()
    if (!clean) return
    setVerifying(true)
    setVerifyChecked(true)
    setVerifyError(null)
    const res = await lookupPublicKta(clean)
    setVerifyResult(res.record)
    setVerifyError(res.error)
    setVerifying(false)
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

      {/* Panel Kanan: Login Pengurus & Verifikasi KTA Anggota */}
      <div className="flex items-center justify-center bg-[#F7F8F6] px-6 py-10 dark:bg-[#0D1917] sm:px-12">
        <div className="w-full max-w-md">
          <div className="mb-5 flex items-center justify-between gap-3">
            <Logo size={52} className="!bg-[#F9F6F0] rounded-2xl p-1.5 shadow-md ring-1 ring-slate-200 dark:ring-[#1F3834]" />
          </div>

          {/* Toggle Tab: Login Pengurus vs Verifikasi KTA Anggota */}
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-[#1F3834] dark:bg-[#132421]">
            <button
              type="button"
              onClick={() => setTab('login')}
              className={`rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${
                tab === 'login'
                  ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Login Pengurus
            </button>
            <button
              type="button"
              onClick={() => setTab('verify')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${
                tab === 'verify'
                  ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Verifikasi KTA Anggota
            </button>
          </div>

          {tab === 'login' ? (
            <>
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
                  className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={(e) => void onSubmitLogin(e)} className="mt-6 space-y-4">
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
            </>
          ) : (
            /* Tab Publik: Verifikasi KTA Anggota */
            <div>
              <h2 className="text-2xl font-extrabold leading-snug tracking-tight text-[#08473F] dark:text-[#2DD4BF]">
                Verifikasi KTA Anggota HIMKI
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Masukkan Nomor Anggota KTA (contoh: <span className="font-mono text-xs font-semibold">H 0001/SMR/HIMKI/XI/2022</span>) untuk memeriksa keaslian status keanggotaan resmi.
              </p>

              <form onSubmit={(e) => void onSubmitVerify(e)} className="mt-5 space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={ktaQuery}
                    onChange={(e) => setKtaQuery(e.target.value)}
                    placeholder="H 0001/SMR/HIMKI/XI/2022"
                    className="input-base pl-10"
                  />
                </div>
                <button type="submit" disabled={verifying || !ktaQuery.trim()} className="btn-primary w-full py-3">
                  {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  {verifying ? 'Memeriksa…' : 'Cek Keaslian KTA'}
                </button>
              </form>

              {verifyError && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  {verifyError}
                </div>
              )}

              {!verifying && !verifyError && verifyChecked && verifyResult && (
                <div
                  className={`mt-5 rounded-xl border p-4 text-sm ${
                    verifyResult.status_keanggotaan === 'Aktif'
                      ? 'border-[#0D6E62]/30 bg-teal-50/70 dark:border-[#2DD4BF]/30 dark:bg-teal-500/10'
                      : 'border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {verifyResult.status_keanggotaan === 'Aktif' ? (
                      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0D6E62] dark:text-[#2DD4BF]" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold uppercase tracking-wide text-[#08473F] dark:text-[#2DD4BF]">
                        {verifyResult.status_keanggotaan === 'Aktif'
                          ? 'TERVERIFIKASI — ANGGOTA RESMI HIMKI'
                          : `STATUS: ${verifyResult.status_keanggotaan}`}
                      </div>
                      <div className="mt-1 font-bold text-slate-900 dark:text-white">
                        {formatCompanyName(verifyResult.nama_perusahaan, verifyResult.badan_usaha)}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {verifyResult.dpd_name || '-'} · No. {verifyResult.nomor_anggota}
                      </div>
                      <Link
                        to={`/verify/${encodeURIComponent(verifyResult.nomor_anggota)}`}
                        className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#0D6E62] hover:underline dark:text-[#2DD4BF]"
                      >
                        Lihat Sertifikat Verifikasi Lengkap
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {!verifying && !verifyError && verifyChecked && !verifyResult && (
                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong>Nomor Anggota Tidak Ditemukan.</strong> Pastikan nomor KTA diketik sesuai sertifikat resmi.
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="mt-8 border-t border-slate-100 pt-6 text-center text-xs leading-relaxed text-slate-500 dark:border-[#1F3834] dark:text-slate-400">
            Perlu Bantuan Akses? Hubungi Sekretariat DPP HIMKI (
            <a href="mailto:info@himki.id" className="font-semibold text-navy hover:underline dark:text-gold">
              info@himki.id
            </a>
            )
          </p>
        </div>
      </div>
    </div>
  )
}
