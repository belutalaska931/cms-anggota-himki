import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Camera,
  ExternalLink,
  Lock,
  Loader2,
  MapPin,
  QrCode,
  ScanLine,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import Logo from '../components/Logo'
import { formatCompanyName } from '../lib/formatCompany'
import { formatIdDate, resolveKtaDates } from '../lib/kta'
import { lookupPublicKta } from '../lib/verifyKta'
import type { PublicVerifyResult } from '../lib/verifyKta'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Mockup visual contoh Sertifikat KTA HIMKI tersensor penuh (tanpa aset TTD/Stempel asli) */
function CensoredKtaMockup() {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="relative overflow-hidden rounded-2xl border border-slate-300/90 bg-[#F9F6F0] text-[#111827] shadow-lg dark:border-[#1F3834]">
        {/* Aksen anyaman halus sisi kanan */}
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-1/3 opacity-20"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="kta-mockup-weave" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M0 8 Q4 3 8 8 T16 8" stroke="#0D6E62" strokeWidth="1" fill="none" />
              <path d="M8 0 Q13 4 8 8 T8 16" stroke="#7FB5AC" strokeWidth="0.9" fill="none" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#kta-mockup-weave)" />
        </svg>

        <div className="relative p-4 pb-8 sm:p-6 sm:pb-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:gap-6">
            {/* Sisi Kiri: Logo HIMKI */}
            <div className="flex shrink-0 items-center gap-3 sm:w-24 sm:flex-col sm:items-center sm:pt-2">
              <Logo size={56} className="!bg-white shadow-sm ring-1 ring-slate-200" />
              <div className="text-left sm:text-center">
                <div className="text-xs font-extrabold tracking-[0.28em] text-[#0D6E62]">HIMKI</div>
                <div className="text-[9px] text-slate-500 sm:hidden">Contoh Pratinjau KTA</div>
              </div>
            </div>

            {/* Sisi Kanan / Utama: Data Tersensor X */}
            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <div className="text-xs font-bold leading-snug sm:text-sm">
                  Himpunan Industri Mebel dan Kerajinan Indonesia
                </div>
                <div className="text-[10px] italic text-slate-600 sm:text-xs">
                  Indonesia Furniture and Craft Industry Association
                </div>
              </div>

              <div className="pt-0.5">
                <div className="text-xs font-extrabold uppercase tracking-wide text-[#0D6E62] sm:text-sm">
                  KARTU TANDA ANGGOTA
                </div>
                <div className="text-[10px] italic text-slate-600">Certificate of Ordinary Member</div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-slate-800">
                  No. Anggota: X XXXX/XXX/HIMKI/XX/2026
                </div>
              </div>

              <div className="grid grid-cols-[112px_10px_1fr] gap-y-1 text-[11px] leading-snug sm:grid-cols-[125px_12px_1fr] sm:text-xs">
                <span className="text-slate-600">Nama Perusahaan</span>
                <span>:</span>
                <span className="font-mono font-bold">PT. XXXXX XXXXX INDONESIA</span>

                <span className="text-slate-600">Pimpinan</span>
                <span>:</span>
                <span className="font-mono">XXXXX XXXXX</span>

                <span className="text-slate-600">Alamat</span>
                <span>:</span>
                <span className="font-mono">Jl. XXXXX XXXXX No. XX, XXXXX</span>
              </div>

              <div className="space-y-0.5 pt-0.5 text-[11px] text-slate-700">
                <div>
                  Adalah Anggota <strong className="font-mono">DPD XXXXX XXXXX</strong>
                </div>
                <div>
                  Berlaku: <span className="font-mono">XX XXXXX 2026 s/d XX XXXXX 2030</span>
                </div>
              </div>

              {/* Area Bawah: Kiri = Sensor TTD & Stempel, Kanan = Highlight QR Code */}
              <div className="mt-4 flex flex-wrap items-end justify-between gap-4 pt-2">
                {/* Kotak Sensor TTD & Stempel (TANPA aset asli) */}
                <div className="flex flex-col items-start">
                  <div className="relative flex h-16 w-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-400/90 bg-slate-200/75 px-2 text-center backdrop-blur-md">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/85 px-2 py-0.5 text-[9px] font-bold tracking-wider text-white">
                      <Lock className="h-2.5 w-2.5" />
                      TTD &amp; STEMPEL DISENSOR
                    </span>
                    <span className="mt-1 text-[9px] text-slate-500">Dilindungi untuk keamanan</span>
                  </div>
                  <div className="mt-1 text-[10px] font-medium text-slate-500">Ketua Umum DPP HIMKI</div>
                </div>

                {/* Sorotan QR Code Pojok Kanan Bawah */}
                <div className="relative flex flex-col items-end">
                  {/* Label Panah Emas */}
                  <div className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-[#C89B3C] px-2.5 py-1 text-[10px] font-extrabold text-[#08473F] shadow-md">
                    <ScanLine className="h-3 w-3" />
                    <span>Scan QR Code di sini ↓</span>
                  </div>

                  {/* Ilustrasi QR Code dengan Cincin Emas Berdenyut */}
                  <div className="relative">
                    <span className="pointer-events-none absolute -inset-1.5 animate-pulse rounded-xl ring-2 ring-[#C89B3C]" />
                    <div className="relative flex h-14 w-14 items-center justify-center rounded-lg bg-white p-1.5 shadow-md ring-2 ring-[#C89B3C]">
                      <QrCode className="h-10 w-10 text-[#08473F]" />
                    </div>
                  </div>
                  <div className="mt-1.5 text-[9px] text-slate-500">©copyright by HIMKI 2026</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dua Garis Strip Hijau Bawah KTA */}
        <div className="h-2 w-full bg-[#7FB5AC]" />
        <div className="h-3 w-full bg-[#0D6E62]" />
      </div>
    </div>
  )
}

export default function VerifyMemberPage() {
  const { lookupKey } = useParams<{ lookupKey?: string }>()
  const cleanKey = lookupKey ? decodeURIComponent(lookupKey).trim() : ''
  const isValidUuid = Boolean(cleanKey && UUID_RE.test(cleanKey))

  const [loading, setLoading] = useState(isValidUuid)
  const [checked, setChecked] = useState(Boolean(cleanKey))
  const [record, setRecord] = useState<PublicVerifyResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    if (!cleanKey) {
      setLoading(false)
      setChecked(false)
      setRecord(null)
      setError(null)
      return
    }
    if (!isValidUuid) {
      // Tolak parameter non-UUID secara langsung (mencegah enumerasi nomor anggota manual)
      setLoading(false)
      setChecked(true)
      setRecord(null)
      setError(null)
      return
    }

    setLoading(true)
    setChecked(true)
    setError(null)
    void lookupPublicKta(cleanKey).then((res) => {
      if (!active) return
      setRecord(res.record)
      setError(res.error)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [cleanKey, isValidUuid])

  const dates = record
    ? resolveKtaDates(record.tanggal_terbit_kta, record.berlaku_sampai, record.created_at)
    : null
  const isActive = record?.status_keanggotaan === 'Aktif'
  const displayName = record ? formatCompanyName(record.nama_perusahaan, record.badan_usaha) : ''
  const showGuide = !loading && (!checked || !record)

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
                Portal Verifikasi Keaslian KTA Digital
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
        {/* Loading saat memverifikasi QR UUID */}
        {loading && (
          <div className="card flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#0D6E62] dark:text-[#2DD4BF]" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Memverifikasi keaslian QR Code KTA pada server nasional HIMKI…
            </p>
          </div>
        )}

        {/* Error RPC */}
        {!loading && error && (
          <div className="card border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <strong>Gagal melakukan verifikasi:</strong> {error}
          </div>
        )}

        {/* Hasil Verifikasi QR Valid: Aktif */}
        {!loading && !error && checked && record && isActive && dates && (
          <div className="overflow-hidden rounded-2xl border border-[#0D6E62]/30 bg-white shadow-xl dark:border-[#2DD4BF]/30 dark:bg-[#132421]">
            <div className="bg-gradient-to-r from-[#0B5E54] via-[#0D6E62] to-[#08473F] px-6 py-5 text-white">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/20 px-3.5 py-1 text-xs font-extrabold tracking-wide text-emerald-100 ring-1 ring-emerald-300/40">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
                TERVERIFIKASI — ANGGOTA RESMI HIMKI
              </div>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight">{displayName}</h1>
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
              Terverifikasi resmi melalui pemindaian QR Code Sistem Informasi Keanggotaan Nasional DPP HIMKI.
            </div>
          </div>
        )}

        {/* Hasil Verifikasi QR Valid: Non-Aktif / Pending */}
        {!loading && !error && checked && record && !isActive && (
          <div className="card border-amber-300 p-6 dark:border-amber-700/70">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  STATUS: {record.status_keanggotaan.toUpperCase()}
                </span>
                <h1 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{displayName}</h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  No. Anggota <strong>{record.nomor_anggota}</strong> ({record.nama_dpd || '-'}) tercatat di database HIMKI, namun saat ini berstatus <strong>{record.status_keanggotaan}</strong> (belum/tidak aktif).
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Banner Peringatan bila QR Code Tidak Valid / Tidak Ditemukan */}
        {!loading && !error && checked && !record && (
          <div className="card border-red-200 bg-red-50/80 p-5 dark:border-red-900/70 dark:bg-red-950/30">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-300">
                <XCircle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-red-700 dark:text-red-300">
                  QR Code KTA Tidak Valid atau Tidak Ditemukan
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-red-700/90 dark:text-red-300/90">
                  Tautan verifikasi tidak cocok dengan data resmi HIMKI. Pastikan Anda memindai langsung QR Code yang tertera pada Sertifikat KTA resmi, atau hubungi Sekretariat DPP HIMKI (<a href="mailto:info@himki.id" className="font-semibold underline">info@himki.id</a>).
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Panduan Scan QR & Mockup Sertifikat KTA Tersensor (saat /verify dibuka langsung atau QR tidak valid) */}
        {showGuide && (
          <div className="overflow-hidden rounded-2xl border border-[#0D6E62]/25 bg-white shadow-lg dark:border-[#1F3834] dark:bg-[#132421]">
            {/* Header Panduan HIMKI Deep Teal */}
            <div className="bg-gradient-to-r from-[#0B5E54] via-[#0D6E62] to-[#08473F] px-6 py-6 text-white">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wide text-[#F7E9C4]">
                <QrCode className="h-3.5 w-3.5" />
                VERIFIKASI EKSKLUSIF QR CODE
              </div>
              <h1 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">
                Verifikasi Keaslian KTA Digital HIMKI
              </h1>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-teal-50/90 sm:text-sm">
                Demi keamanan dan kerahasiaan data anggota, verifikasi keabsahan KTA hanya dapat dilakukan dengan memindai (scan) QR Code yang tertera pada Sertifikat KTA resmi.
              </p>
            </div>

            <div className="space-y-6 p-6">
              {/* 3 Langkah Singkat Cara Verifikasi */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200/80 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D6E62] text-xs font-bold text-white dark:bg-[#D4A338] dark:text-[#08473F]">
                      1
                    </span>
                    <Camera className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                  </div>
                  <div className="mt-2.5 text-xs font-bold text-slate-900 dark:text-white">
                    Buka Kamera / Pemindai QR
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    Buka aplikasi Kamera bawaan atau aplikasi pemindai QR pada ponsel Anda.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D6E62] text-xs font-bold text-white dark:bg-[#D4A338] dark:text-[#08473F]">
                      2
                    </span>
                    <ScanLine className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                  </div>
                  <div className="mt-2.5 text-xs font-bold text-slate-900 dark:text-white">
                    Arahkan ke QR Pojok Kanan Bawah
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    Arahkan kamera ke kotak QR Code di pojok kanan bawah Sertifikat KTA HIMKI.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D6E62] text-xs font-bold text-white dark:bg-[#D4A338] dark:text-[#08473F]">
                      3
                    </span>
                    <ExternalLink className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                  </div>
                  <div className="mt-2.5 text-xs font-bold text-slate-900 dark:text-white">
                    Buka Tautan Resmi HIMKI
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    Ketuk tautan resmi <code className="font-mono text-[10px] font-semibold">anggota.himki.id/verify/...</code> untuk melihat status keanggotaan aktif.
                  </p>
                </div>
              </div>

              {/* Pratinjau Contoh Sertifikat KTA Tersensor */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
                    Ilustrasi Letak QR Code pada Sertifikat KTA Resmi
                  </span>
                  <span className="text-[11px] text-slate-400">Data &amp; TTD disensor</span>
                </div>
                <CensoredKtaMockup />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
