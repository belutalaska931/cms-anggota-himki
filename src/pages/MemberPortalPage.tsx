import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Award,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Receipt,
  ShieldCheck,
  Trophy,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import KtaCard, { KTA_HEIGHT, KTA_WIDTH } from '../components/members/KtaCard'
import MemberSelfServiceForm from '../components/members/MemberSelfServiceForm'
import {
  CompanyLogo,
  EksporBadge,
  IuranBadge,
  normalizeRiwayatPartisipasi,
  SkalaBadge,
  StatusBadge,
} from '../components/members/MemberParts'
import { formatCompanyName } from '../lib/formatCompany'
import { formatIdDate, resolveKtaDates } from '../lib/kta'
import { calculateMemberCompleteness } from '../utils/completeness'
import { generateProtectedKtaPdf } from '../utils/securePdfManager'
import { logAuditActivity } from '../utils/auditLogger'
import { useAuth } from '../context/AuthContext'
import { useDataCache } from '../context/DataCacheContext'
import { useToast } from '../context/ToastContext'

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => resolve()
    img.src = src
  })
}

export default function MemberPortalPage() {
  const { user } = useAuth()
  const {
    myMember: member,
    myDpdName: dpdName,
    myMemberLoading,
    myMemberHasData,
    myMemberError,
    ensureMyMemberFresh,
    updateCachedMyMember,
  } = useDataCache()
  const toast = useToast()

  // Pratinjau & Unduh KTA Digital
  const ktaContainerRef = useRef<HTMLDivElement>(null)
  const ktaCaptureRef = useRef<HTMLDivElement>(null)
  const [ktaScale, setKtaScale] = useState(0.5)
  const [downloadingKta, setDownloadingKta] = useState(false)

  useEffect(() => {
    ensureMyMemberFresh()
  }, [ensureMyMemberFresh])

  useEffect(() => {
    const el = ktaContainerRef.current
    if (!el || !member) return
    const update = () => {
      if (el.clientWidth > 0) {
        setKtaScale(Math.min(1, el.clientWidth / KTA_WIDTH))
      }
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [member])

  const completeness = useMemo(() => (member ? calculateMemberCompleteness(member) : null), [member])
  const ktaDates = useMemo(
    () => (member ? resolveKtaDates(member.tanggal_terbit_kta, member.berlaku_sampai, member.created_at) : null),
    [member],
  )
  const riwayatPartisipasi = useMemo(
    () => (member ? normalizeRiwayatPartisipasi(member.riwayat_partisipasi) : []),
    [member],
  )

  const handleDownloadKta = async () => {
    if (!member || !ktaCaptureRef.current) return
    setDownloadingKta(true)
    try {
      await preloadImage('/kta-bg.jpg')
      const companyLabel = formatCompanyName(member.nama_perusahaan, member.badan_usaha)
      const { fingerprint } = await generateProtectedKtaPdf({
        element: ktaCaptureRef.current,
        width: KTA_WIDTH,
        height: KTA_HEIGHT,
        memberId: member.id,
        nomorAnggota: member.nomor_anggota,
        namaPerusahaan: companyLabel,
        dpdName,
        mode: 'download',
      })
      void logAuditActivity({
        module: 'Portal Mandiri Anggota',
        action: 'Unduh KTA Digital PDF',
        targetId: member.id,
        targetLabel: `${companyLabel} (${member.nomor_anggota})`,
        details: {
          nomor_anggota: member.nomor_anggota,
          dpd: dpdName,
          id_dokumen: fingerprint,
          sumber: 'Portal Mandiri Anggota',
        },
      })
      toast.success(`KTA Digital terproteksi berhasil diunduh (${fingerprint}).`)
    } catch (err) {
      toast.error(`Gagal mengunduh KTA: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
    } finally {
      setDownloadingKta(false)
    }
  }

  const showSkeleton = myMemberLoading && !myMemberHasData

  if (showSkeleton) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Profil Perusahaan & KTA Saya"
          subtitle="Kelola kelengkapan data 18 butir perusahaan Anda dan unduh Kartu Tanda Anggota (KTA) Digital resmi HIMKI."
        />
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="card h-72 animate-pulse bg-slate-100 dark:bg-slate-800/50 xl:col-span-6" />
          <div className="card h-72 animate-pulse bg-slate-100 dark:bg-slate-800/50 xl:col-span-6" />
        </div>
        <div className="card h-80 animate-pulse bg-slate-100 dark:bg-slate-800/50" />
      </div>
    )
  }

  if (!member || !completeness || !ktaDates) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Profil Perusahaan & KTA Saya" subtitle="Portal Mandiri Anggota HIMKI" />
        <div className="card space-y-3 p-6 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Data Perusahaan Belum Terhubung</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {myMemberError ??
              'Silakan hubungi Sekretariat DPD/DPP HIMKI untuk menghubungkan akun Anda ke data perusahaan.'}
          </p>
        </div>
      </div>
    )
  }

  const displayName = formatCompanyName(member.nama_perusahaan, member.badan_usaha)
  const compBarCls =
    completeness.score >= 80
      ? ''
      : completeness.score >= 50
        ? 'bg-[#D4A338]'
        : 'bg-rose-500'

  const cardProps = {
    memberId: member.id,
    nomorAnggota: member.nomor_anggota,
    namaPerusahaan: displayName,
    pimpinan: member.nama_pic,
    alamat: member.alamat_lengkap,
    dpdName,
    issued: ktaDates.issued,
    expires: ktaDates.expires,
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profil Perusahaan & KTA Saya"
        subtitle="Kelola kelengkapan data 18 butir perusahaan Anda (6 tab lengkap) dan unduh KTA Digital terverifikasi QR."
      />

      {/* BAGIAN ATAS: Ringkasan Status & Skor Kelengkapan + Pratinjau KTA Digital */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Kartu Ringkasan Status & Skor Kelengkapan */}
        <div className="card flex flex-col justify-between space-y-5 p-5 xl:col-span-6">
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <CompanyLogo url={member.logo_url} name={displayName} size={60} />
              <div className="min-w-0 flex-1">
                <h2
                  className="text-lg font-extrabold leading-tight"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {displayName}
                </h2>
                <div className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                  {member.nomor_anggota} · {dpdName}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <StatusBadge value={member.status_keanggotaan} />
                  <SkalaBadge value={member.skala_usaha} />
                  <EksporBadge isEkspor={member.is_ekspor} />
                </div>
              </div>
            </div>

            {/* Progress Bar Kelengkapan 18 Butir */}
            <div className="rounded-xl border border-slate-200 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]">
              <div className="flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                  Skor Kelengkapan Data (18 Butir)
                </div>
                <span className="text-xl font-extrabold" style={{ color: 'var(--accent-text)' }}>
                  {completeness.score}%
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${compBarCls}`}
                  style={{
                    width: `${completeness.score}%`,
                    ...(completeness.score >= 80 ? { backgroundColor: 'var(--accent-primary)' } : {}),
                  }}
                />
              </div>
              <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                {completeness.missing.length === 0 ? (
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Profil perusahaan Anda sudah lengkap ({completeness.filled}/{completeness.total} atribut utama).
                  </span>
                ) : (
                  <div>
                    <span className="font-semibold">Belum dilengkapi ({completeness.missing.length}):</span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">{completeness.missing.join(', ')}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Info Status Iuran & Masa Berlaku KTA */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Receipt className="h-3.5 w-3.5 text-[#D4A338]" /> Status Iuran Tahunan
                </div>
                <div className="mt-2">
                  <IuranBadge status={member.status_iuran} tahun={member.tahun_iuran_terakhir} />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <CalendarClock className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} /> Masa Berlaku KTA
                </div>
                <div className="mt-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  s/d {formatIdDate(ktaDates.expires)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Terbit: {formatIdDate(ktaDates.issued)}
                </div>
              </div>
            </div>
          </div>

          {/* Riwayat Partisipasi Program Nasional */}
          {riwayatPartisipasi.length > 0 && (
            <div className="border-t border-slate-100 pt-3 dark:border-[#1F3834]">
              <div
                className="mb-2 flex items-center gap-1.5 text-xs font-bold"
                style={{ color: 'var(--accent-text)' }}
              >
                <Trophy className="h-3.5 w-3.5 text-[#D4A338]" />
                Riwayat Partisipasi Program HIMKI
              </div>
              <div className="flex flex-wrap gap-1.5">
                {riwayatPartisipasi.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D4A338]/40 bg-[#FCF7E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#7E5918] dark:border-[#D4A338]/30 dark:bg-[#D4A338]/15 dark:text-[#EED48E]"
                  >
                    {p.kategori} {p.tahun}
                    {p.keterangan ? ` · ${p.keterangan}` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Kartu Pratinjau & Unduh KTA Digital Mandiri */}
        <div className="card flex flex-col justify-between space-y-4 p-5 xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#D4A338]" />
              <div>
                <h2 className="text-base font-bold" style={{ color: 'var(--accent-text)' }}>
                  Kartu Tanda Anggota (KTA) Digital
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Dilengkapi QR Code verifikasi publik resmi dan proteksi sidik jari PDF.
                </p>
              </div>
            </div>
            <a
              href={`/verify/${member.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              style={{ color: 'var(--accent-text)' }}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Uji Verifikasi QR
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div ref={ktaContainerRef} className="flex w-full justify-center">
            <div
              className="overflow-hidden rounded-lg shadow-md ring-1 ring-slate-200 dark:ring-[#1F3834]"
              style={{ width: KTA_WIDTH * ktaScale, height: KTA_HEIGHT * ktaScale }}
            >
              <div
                style={{
                  width: KTA_WIDTH,
                  height: KTA_HEIGHT,
                  transform: `scale(${ktaScale})`,
                  transformOrigin: 'top left',
                }}
              >
                <KtaCard {...cardProps} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-[#1F3834]">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Format PDF A5 Landscape resolusi tinggi siap cetak.
            </span>
            <button
              type="button"
              onClick={() => void handleDownloadKta()}
              disabled={downloadingKta}
              className="btn-primary text-xs"
            >
              {downloadingKta ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Unduh PDF KTA Digital
            </button>
          </div>
        </div>
      </div>

      {/* BAGIAN BAWAH: Form Pembaruan Profil Perusahaan 6 Tab (Setara Master Admin) */}
      <MemberSelfServiceForm
        member={member}
        dpdName={dpdName}
        userId={user?.id ?? ''}
        onSaved={(updated) => updateCachedMyMember(updated)}
      />

      {/* Kanvas asli 1000x707px tanpa transform untuk capture html2canvas */}
      <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
        <div ref={ktaCaptureRef} style={{ width: KTA_WIDTH, height: KTA_HEIGHT }}>
          <KtaCard {...cardProps} />
        </div>
      </div>
    </div>
  )
}
