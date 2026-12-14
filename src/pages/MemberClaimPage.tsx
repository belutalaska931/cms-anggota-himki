import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

interface ClaimValidationRaw {
  found?: boolean
  valid?: boolean
  exists?: boolean
  already_claimed?: boolean
  nama_perusahaan?: string | null
  status?: string
}

const NOT_FOUND_MESSAGE =
  'Kombinasi Nomor KTA dan Email Perusahaan tidak cocok. Hubungi Sekretariat DPD/DPP jika email perusahaan belum terdaftar.'

function parseClaimValidation(data: unknown): {
  found: boolean
  alreadyClaimed: boolean
  companyName: string | null
} {
  const row = (Array.isArray(data) ? data[0] : data) as ClaimValidationRaw | null | undefined
  if (!row || typeof row !== 'object') {
    return { found: false, alreadyClaimed: false, companyName: null }
  }
  const notFound =
    row.found === false ||
    row.valid === false ||
    row.exists === false ||
    row.status === 'not_found'
  const alreadyClaimed = Boolean(row.already_claimed) || row.status === 'already_claimed'
  const companyName = typeof row.nama_perusahaan === 'string' && row.nama_perusahaan ? row.nama_perusahaan : null
  return {
    found: !notFound,
    alreadyClaimed,
    companyName,
  }
}

export default function MemberClaimPage() {
  const { session, profile, loading, refreshProfile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [nomorAnggota, setNomorAnggota] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPw, setShowPw] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [alreadyClaimedInfo, setAlreadyClaimedInfo] = useState<{ email: string; companyName: string | null } | null>(
    null,
  )
  const [resetSending, setResetSending] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [pendingEmailConfirm, setPendingEmailConfirm] = useState(false)

  if (!loading && session && profile) {
    return <Navigate to={profile.role === 'member' ? '/my-company' : '/dashboard'} replace />
  }

  const handleSendReset = async () => {
    const targetEmail = alreadyClaimedInfo?.email || email.trim().toLowerCase()
    if (!targetEmail) return
    setResetSending(true)
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(targetEmail, {
      redirectTo: `${window.location.origin}/login`,
    })
    setResetSending(false)
    if (resetErr) {
      toast.error(`Gagal mengirim tautan reset password: ${resetErr.message}`)
      return
    }
    setResetSent(true)
    toast.success(`Tautan reset password telah dikirim ke ${targetEmail}.`)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setAlreadyClaimedInfo(null)
    setResetSent(false)
    setPendingEmailConfirm(false)

    if (!isSupabaseConfigured) {
      setError('Konfigurasi Supabase belum diatur (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).')
      return
    }

    const cleanNomor = nomorAnggota.trim()
    const cleanEmail = email.trim().toLowerCase()

    if (!cleanNomor) {
      setError('Nomor Anggota KTA wajib diisi.')
      return
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Masukkan alamat email perusahaan yang valid.')
      return
    }
    if (password.length < 8) {
      setError('Password baru minimal 8 karakter.')
      return
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok dengan password baru.')
      return
    }

    setSubmitting(true)
    try {
      // 1. Validasi kombinasi Nomor Anggota KTA & Email Perusahaan melalui RPC
      const { data: validationData, error: validationErr } = await supabase.rpc('validate_member_claim', {
        p_nomor_anggota: cleanNomor,
        p_email: cleanEmail,
      })
      if (validationErr) {
        throw new Error(`Gagal memvalidasi data anggota: ${validationErr.message}`)
      }

      const check = parseClaimValidation(validationData)
      if (!check.found) {
        setError(NOT_FOUND_MESSAGE)
        return
      }
      if (check.alreadyClaimed) {
        setAlreadyClaimedInfo({ email: cleanEmail, companyName: check.companyName })
        return
      }

      // 2. Daftarkan akun auth Supabase
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            role: 'member',
            full_name: check.companyName ?? cleanEmail.split('@')[0],
            nomor_anggota: cleanNomor,
          },
        },
      })

      if (signUpErr) {
        const msg = signUpErr.message.toLowerCase()
        if (msg.includes('already registered') || msg.includes('already exists')) {
          setAlreadyClaimedInfo({ email: cleanEmail, companyName: check.companyName })
          return
        }
        throw new Error(signUpErr.message)
      }

      // Bila Supabase membutuhkan konfirmasi email (session belum terbentuk otomatis)
      if (!signUpData.session) {
        // Coba sign-in langsung jika auto-confirm aktif namun session tidak dikembalikan
        const signInAttempt = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
        if (signInAttempt.error || !signInAttempt.data.session) {
          setPendingEmailConfirm(true)
          return
        }
      }

      // 3. Ikat akun ke baris perusahaan anggota & set profile role = 'member'
      const { error: claimErr } = await supabase.rpc('complete_member_claim', {
        p_nomor_anggota: cleanNomor,
        p_email: cleanEmail,
      })
      if (claimErr) {
        throw new Error(`Aktivasi akun gagal diselesaikan: ${claimErr.message}`)
      }

      // 4. Segarkan profil di AuthContext lalu arahkan langsung ke Portal Mandiri Anggota
      await refreshProfile()
      toast.success('Aktivasi akun perusahaan berhasil! Selamat datang di Portal Anggota HIMKI.')
      navigate('/my-company', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat aktivasi akun.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Panel Kiri: Visual Branding HIMKI */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B5E54] via-[#095249] to-[#08473F] p-12 text-white lg:flex">
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="himki-claim-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M0 16 Q8 8 16 16 T32 16" fill="none" stroke="white" strokeWidth="1" />
              <path d="M16 0 Q24 8 16 16 T16 32" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#himki-claim-grid)" />
        </svg>
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-teal-300/10 blur-3xl" />

        <div className="relative flex flex-1 flex-col items-center justify-center text-center">
          <Logo size={88} className="!bg-[#F9F6F0] rounded-2xl p-2 shadow-xl ring-4 ring-white/15" />
          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#D4A338]/20 px-3 py-1 text-xs font-semibold text-[#F7E9C4] ring-1 ring-[#D4A338]/40">
            <Award className="h-3.5 w-3.5 text-[#D4A338]" />
            Portal Mandiri Anggota HIMKI
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-wide text-white">
            Aktivasi Akun Perusahaan
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-teal-50/85">
            Kelola profil perusahaan 18 butir secara mandiri, pantau status keanggotaan &amp; iuran, serta unduh KTA Digital resmi HIMKI kapan saja.
          </p>
        </div>

        <div className="relative border-t border-white/15 pt-6 text-center">
          <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-gold" />
          <p className="text-xs font-medium tracking-wide text-white/90">
            Himpunan Industri Mebel dan Kerajinan Indonesia (DPP HIMKI)
          </p>
        </div>
      </div>

      {/* Panel Kanan: Form Aktivasi Akun Mandiri */}
      <div className="flex items-center justify-center bg-[#F7F8F6] px-6 py-10 dark:bg-[#0D1917] sm:px-12">
        <div className="w-full max-w-md">
          <div className="mb-5 flex items-center justify-between">
            <Logo size={48} className="!bg-[#F9F6F0] rounded-2xl p-1.5 shadow-md ring-1 ring-slate-200 dark:ring-[#1F3834]" />
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6E62] hover:underline dark:text-[#2DD4BF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Login
            </Link>
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-navy dark:text-white">
            Aktivasi Akun Perusahaan
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Masukkan <strong>Nomor Anggota KTA</strong> dan <strong>Email Perusahaan</strong> yang terdaftar di database HIMKI untuk membuat kata sandi portal Anda.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {alreadyClaimedInfo && (
            <div
              role="status"
              className="mt-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <div className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <div className="font-bold">
                    Akun Perusahaan Sudah Diaktivasi
                    {alreadyClaimedInfo.companyName ? ` (${alreadyClaimedInfo.companyName})` : ''}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed">
                    Perusahaan ini sudah memiliki akun portal mandiri aktif. Silakan masuk melalui halaman Login atau gunakan tombol Lupa Password di bawah.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E62] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#095249] dark:bg-[#D4A338] dark:text-[#08473F]"
                >
                  Masuk ke Halaman Login
                </Link>
                <button
                  type="button"
                  disabled={resetSending || resetSent}
                  onClick={() => void handleSendReset()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/70 disabled:opacity-60 dark:border-amber-700 dark:bg-[#132421] dark:text-amber-200"
                >
                  {resetSending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {resetSent ? 'Tautan Reset Terkirim' : 'Lupa Password'}
                </button>
              </div>
            </div>
          )}

          {pendingEmailConfirm && (
            <div
              role="status"
              className="mt-5 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Periksa Email Perusahaan Anda
              </div>
              <p className="text-xs leading-relaxed">
                Tautan verifikasi akun telah dikirim ke <strong>{email.trim()}</strong>. Setelah mengonfirmasi email tersebut, silakan masuk melalui halaman Login untuk mengakses Portal Mandiri Anggota.
              </p>
              <Link
                to="/login"
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E62] px-3.5 py-2 text-xs font-semibold text-white"
              >
                Menuju Halaman Login
              </Link>
            </div>
          )}

          <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="nomor_anggota" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Nomor Anggota KTA
              </label>
              <div className="relative">
                <Award className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="nomor_anggota"
                  type="text"
                  required
                  value={nomorAnggota}
                  onChange={(e) => setNomorAnggota(e.target.value)}
                  className="input-base pl-10 font-mono"
                  placeholder="contoh: H 0001/SMR/HIMKI/XI/2026"
                />
              </div>
            </div>

            <div>
              <label htmlFor="claim_email" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Email Perusahaan Terdaftar
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="claim_email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-base pl-10"
                  placeholder="info@perusahaan.co.id"
                />
              </div>
            </div>

            <div>
              <label htmlFor="claim_password" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Buat Password Baru (minimal 8 karakter)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="claim_password"
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-base pl-10 pr-10"
                  placeholder="Minimal 8 karakter"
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

            <div>
              <label htmlFor="claim_confirm" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="claim_confirm"
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="input-base pl-10"
                  placeholder="Ulangi password baru"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D6E62] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#095249] focus:outline-none focus:ring-2 focus:ring-[#D4A338]/60 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#D4A338] dark:text-[#08473F] dark:hover:bg-[#E3BC5A]"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Memverifikasi & Mengaktivasi…' : 'Aktivasi Akun Perusahaan'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Email perusahaan belum terdaftar atau berubah? Hubungi Sekretariat DPD/DPP HIMKI (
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
