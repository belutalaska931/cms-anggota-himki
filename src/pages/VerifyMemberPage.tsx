import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import Logo from '../components/Logo'
import { formatCompanyName } from '../lib/formatCompany'
import { formatIdDate, resolveKtaDates } from '../lib/kta'
import { lookupPublicKta } from '../lib/verifyKta'
import type { PublicVerifyResult } from '../lib/verifyKta'

export default function VerifyMemberPage() {
  const { lookupKey } = useParams<{ lookupKey?: string }>()
  const navigate = useNavigate()

  const decodedKey = lookupKey ? decodeURIComponent(lookupKey) : ''
  const [query, setQuery] = useState(decodedKey)
  const [loading, setLoading] = useState(Boolean(decodedKey))
  const [searched, setSearched] = useState(Boolean(decodedKey))
  const [record, setRecord] = useState<PublicVerifyResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const runVerify = useCallback(async (key: string) => {
    const clean = key.trim()
    if (!clean) {
      setSearched(false)
      setRecord(null)
      setError(null)
      return
    }
    setLoading(true)
    setSearched(true)
    setError(null)
    const res = await lookupPublicKta(clean)
    setRecord(res.record)
    setError(res.error)
    setLoading(false)
  }, [])

  useEffect(() => {
    setQuery(decodedKey)
    if (decodedKey) {
      void runVerify(decodedKey)
    } else {
      setSearched(false)
      setRecord(null)
      setError(null)
      setLoading(false)
    }
  }, [decodedKey, runVerify])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const clean = query.trim()
    if (!clean) return
    navigate(`/verify/${encodeURIComponent(clean)}`)
  }

  const dates = record
    ? resolveKtaDates(record.tanggal_terbit_kta, record.berlaku_sampai, record.created_at)
    : null
  const isActive = record?.status_keanggotaan === 'Aktif'
  const displayName = record ? formatCompanyName(record.nama_perusahaan, record.badan_usaha) : ''

  return (
    <div className="min-h-screen bg-[#F7F8F6] dark:bg-[#0D1917]">
      {/* Header Publik Resmi HIMKI */}
      <header className="border-b border-white/10 bg-gradient-to-r from-[#0B5E54] to-[#08473F] text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo size={42} className="!bg-[#F9F6F0]" />
            <div className="leading-tight">
              <div className="text-sm font-extrabold tracking-wide">HIMKI</div>
              <div className="text-[11px] text-[#F7E9C4]/90">
                Portal Verifikasi Keaslian KTA Nasional
              </div>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Login Pengurus
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        {/* Form Pencarian Nomor Anggota */}
        <div className="card p-5 sm:p-6">
          <h1 className="text-xl font-extrabold text-[#08473F] dark:text-[#2DD4BF]">
            Verifikasi Keaslian Kartu Tanda Anggota (KTA)
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Masukkan Nomor Anggota KTA untuk memeriksa keabsahan keanggotaan resmi Himpunan Industri Mebel dan Kerajinan Indonesia (HIMKI).
          </p>

          <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Contoh: H 0001/SMR/HIMKI/XI/2022"
                className="input-base pl-10"
              />
            </div>
            <button type="submit" disabled={loading || !query.trim()} className="btn-primary shrink-0">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Cek Keaslian KTA
            </button>
          </form>
        </div>

        {/* Status Loading */}
        {loading && (
          <div className="card flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#0D6E62] dark:text-[#2DD4BF]" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Memverifikasi data keanggotaan pada server nasional HIMKI…
            </p>
          </div>
        )}

        {/* Error RPC */}
        {!loading && error && (
          <div className="card border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <strong>Gagal melakukan verifikasi:</strong> {error}
          </div>
        )}

        {/* Hasil Verifikasi: Ditemukan & Aktif */}
        {!loading && !error && searched && record && isActive && dates && (
          <div className="overflow-hidden rounded-2xl border border-[#0D6E62]/30 bg-white shadow-xl dark:border-[#2DD4BF]/30 dark:bg-[#132421]">
            <div className="bg-gradient-to-r from-[#0B5E54] via-[#0D6E62] to-[#08473F] px-6 py-5 text-white">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/20 px-3.5 py-1 text-xs font-extrabold tracking-wide text-emerald-100 ring-1 ring-emerald-300/40">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
                TERVERIFIKASI — ANGGOTA RESMI HIMKI
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight">{displayName}</h2>
              <p className="mt-1 font-mono text-sm text-[#F7E9C4]">
                No. Anggota: {record.nomor_anggota}
              </p>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F7F8F6] p-3.5 dark:bg-[#0D1917]">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-[#0D6E62] dark:text-[#2DD4BF]" />
                  Wilayah DPD
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {record.nama_dpd || '-'}
                </div>
              </div>

              <div className="rounded-xl bg-[#F7F8F6] p-3.5 dark:bg-[#0D1917]">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Building2 className="h-3.5 w-3.5 text-[#0D6E62] dark:text-[#2DD4BF]" />
                  Badan Usaha
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {record.badan_usaha || '-'}
                </div>
              </div>

              <div className="rounded-xl bg-[#F7F8F6] p-3.5 dark:bg-[#0D1917]">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3.5 w-3.5 text-[#0D6E62] dark:text-[#2DD4BF]" />
                  Tanggal Terbit KTA
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {formatIdDate(dates.issued)}
                </div>
              </div>

              <div className="rounded-xl bg-[#F7F8F6] p-3.5 dark:bg-[#0D1917]">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3.5 w-3.5 text-[#D4A338]" />
                  Masa Berlaku KTA
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  s/d {formatIdDate(dates.expires)}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 bg-[#F7F8F6]/60 px-6 py-3 text-center text-[11px] text-slate-500 dark:border-[#1F3834] dark:bg-[#0D1917]/50 dark:text-slate-400">
              Data terverifikasi langsung dari Sistem Informasi Keanggotaan Nasional DPP HIMKI. Informasi kontak dan finansial dilindungi sesuai kebijakan privasi.
            </div>
          </div>
        )}

        {/* Hasil Verifikasi: Ditemukan tapi Non-Aktif / Pending */}
        {!loading && !error && searched && record && !isActive && (
          <div className="card border-amber-300 p-6 dark:border-amber-700/70">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  STATUS: {record.status_keanggotaan.toUpperCase()}
                </span>
                <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{displayName}</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  No. Anggota <strong>{record.nomor_anggota}</strong> ({record.nama_dpd || '-'}) tercatat di database HIMKI, namun saat ini berstatus <strong>{record.status_keanggotaan}</strong> (belum/tidak aktif).
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Hasil Verifikasi: Tidak Ditemukan */}
        {!loading && !error && searched && !record && (
          <div className="card border-red-200 p-6 dark:border-red-900/70">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-300">
                <XCircle className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-red-700 dark:text-red-300">
                  Data KTA Tidak Ditemukan
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Nomor anggota atau kode verifikasi <strong className="font-mono">{decodedKey}</strong> tidak terdaftar dalam Sistem Informasi Keanggotaan Nasional HIMKI. Pastikan penulisan nomor sudah benar atau hubungi Sekretariat DPP HIMKI (<a href="mailto:info@himki.id" className="font-semibold text-[#0D6E62] underline dark:text-[#2DD4BF]">info@himki.id</a>).
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
