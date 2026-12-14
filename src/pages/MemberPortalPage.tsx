import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  LifeBuoy,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import KtaCard, { KTA_HEIGHT, KTA_WIDTH } from '../components/members/KtaCard'
import MemberSelfServiceForm from '../components/members/MemberSelfServiceForm'
import MemberHelpdeskSection from '../components/helpdesk/MemberHelpdeskSection'
import {
  CompanyLogo,
  EksporBadge,
  IuranBadge,
  normalizeRiwayatPartisipasi,
  SkalaBadge,
  StatusBadge,
} from '../components/members/MemberParts'
import { supabase } from '../lib/supabase'
import { formatCompanyName } from '../lib/formatCompany'
import { formatIdDate, resolveKtaDates } from '../lib/kta'
import { calculateMemberCompleteness } from '../utils/completeness'
import { useAuth } from '../context/AuthContext'
import { useDataCache } from '../context/DataCacheContext'
import { useToast } from '../context/ToastContext'
import type { Anggota } from '../types/anggota'

const MEMBER_PORTAL_COLS =
  'id, user_id, nomor_anggota, nama_perusahaan, badan_usaha, skala_usaha, dpd_id, alamat_lengkap, kota_kabupaten, email_utama, telepon_pic, nama_pic, website_url, katalog_url, status_keanggotaan, logo_url, dokumen_legalitas_url, tanggal_terbit_kta, berlaku_sampai, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, created_at, status_badan_usaha, tahun_berdiri, nomor_npwp, alamat_npwp, fax_kantor, alamat_pabrik, alamat_showroom, nama_owner, no_hp_owner, omset_tahunan_idr, pasar_dalam_negeri_persen, pasar_luar_negeri_persen, bidang_usaha, produk_detail, merek_produk, kategori_produk, kebutuhan_bahan_baku, kapasitas_pcs_bulan, kapasitas_container_bulan, tenaga_kerja_tetap, tenaga_kerja_tidak_tetap, dokumen_legalitas, sertifikat_dimiliki, foto_produk_urls, status_iuran, tahun_iuran_terakhir, riwayat_partisipasi'

const MEMBER_PORTAL_COLS_FALLBACK =
  'id, user_id, nomor_anggota, nama_perusahaan, badan_usaha, skala_usaha, dpd_id, alamat_lengkap, kota_kabupaten, email_utama, telepon_pic, nama_pic, website_url, katalog_url, status_keanggotaan, logo_url, dokumen_legalitas_url, tanggal_terbit_kta, berlaku_sampai, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, created_at'

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => resolve()
    img.src = src
  })
}

export default function MemberPortalPage() {
  const { user, profile } = useAuth()
  const { activeTiketCount } = useDataCache()
  const toast = useToast()

  const [portalTab, setPortalTab] = useState<'profil' | 'helpdesk'>('profil')
  const [member, setMember] = useState<Anggota | null>(null)
  const [dpdName, setDpdName] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Pratinjau & Unduh KTA Digital
  const ktaContainerRef = useRef<HTMLDivElement>(null)
  const ktaCaptureRef = useRef<HTMLDivElement>(null)
  const [ktaScale, setKtaScale] = useState(0.5)
  const [downloadingKta, setDownloadingKta] = useState(false)

  const loadMyCompany = useCallback(
    async (isManual = false) => {
      if (!user) return
      if (isManual) setRefreshing(true)
      else setLoading(true)
      setLoadError(null)

      try {
        let res = await supabase
          .from('anggota')
          .select(`${MEMBER_PORTAL_COLS}, dpd:dpd_id ( id, name )`)
          .eq('user_id', user.id)
          .single()

        if (res.error) {
          res = await supabase
            .from('anggota')
            .select(`${MEMBER_PORTAL_COLS_FALLBACK}, dpd:dpd_id ( id, name )`)
            .eq('user_id', user.id)
            .single()
        }

        if (res.error || !res.data) {
          setMember(null)
          setLoadError(
            res.error?.code === 'PGRST116'
              ? 'Akun Anda belum terhubung ke data perusahaan HIMKI manapun. Hubungi Sekretariat DPD/DPP HIMKI.'
              : res.error?.message ?? 'Data perusahaan tidak ditemukan.',
          )
          return
        }

        const raw = res.data as unknown as Anggota & {
          dpd?: { id: string; name?: string; nama_dpd?: string } | { id: string; name?: string; nama_dpd?: string }[] | null
        }
        const dpdObj = Array.isArray(raw.dpd) ? (raw.dpd[0] ?? null) : raw.dpd
        const resolvedDpdName = dpdObj?.name ?? dpdObj?.nama_dpd ?? profile?.dpd?.name ?? 'DPD HIMKI'

        setMember({ ...raw, dpd: dpdObj ? { id: dpdObj.id, name: resolvedDpdName } : null })
        setDpdName(resolvedDpdName)
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat data perusahaan.')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, profile?.dpd?.name],
  )

  useEffect(() => {
    void loadMyCompany(false)
  }, [loadMyCompany])

  useEffect(() => {
    const el = ktaContainerRef.current
    if (!el || !member || portalTab !== 'profil') return
    const update = () => {
      if (el.clientWidth > 0) {
        setKtaScale(Math.min(1, el.clientWidth / KTA_WIDTH))
      }
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [member, portalTab])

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
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
      const canvas = await html2canvas(ktaCaptureRef.current, {
        scale: 2,
        width: KTA_WIDTH,
        height: KTA_HEIGHT,
        backgroundColor: '#F9F6F0',
        useCORS: true,
        logging: false,
      })
      const img = canvas.toDataURL('image/png')
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' })
      pdf.addImage(img, 'PNG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight())
      const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim()
      pdf.save(`KTA-${safe(member.nomor_anggota)}-${safe(member.nama_perusahaan)}.pdf`)
      toast.success('KTA Digital berhasil diunduh sebagai PDF.')
    } catch (err) {
      toast.error(`Gagal mengunduh KTA: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
    } finally {
      setDownloadingKta(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#D4A338]" />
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
            {loadError ?? 'Silakan hubungi Sekretariat DPD/DPP HIMKI untuk menghubungkan akun Anda ke data perusahaan.'}
          </p>
          <div className="pt-2">
            <button type="button" onClick={() => void loadMyCompany(true)} className="btn-primary text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Muat Ulang
            </button>
          </div>
        </div>
      </div>
    )
  }

  const displayName = formatCompanyName(member.nama_perusahaan, member.badan_usaha)
  const compBarCls =
    completeness.score >= 80
      ? 'bg-[#0D6E62] dark:bg-[#2DD4BF]'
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Profil Perusahaan & KTA Saya"
          subtitle="Kelola kelengkapan data perusahaan Anda (18 butir resmi HIMKI), unduh KTA Digital terverifikasi QR, atau ajukan advokasi Helpdesk."
        />
        <button
          type="button"
          onClick={() => void loadMyCompany(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200 dark:hover:bg-[#1F3834]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-gold' : ''}`} />
          Muat Ulang Data
        </button>
      </div>

      {/* Tab Portal Anggota: Profil & KTA vs Layanan Advokasi & Helpdesk HIMKI */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-[#1F3834]">
        <button
          type="button"
          onClick={() => setPortalTab('profil')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
            portalTab === 'profil'
              ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-300 dark:hover:bg-[#1F3834]'
          }`}
        >
          <Building2 className="h-4 w-4 shrink-0" />
          Profil Perusahaan &amp; KTA Digital
        </button>
        <button
          type="button"
          onClick={() => setPortalTab('helpdesk')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
            portalTab === 'helpdesk'
              ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-300 dark:hover:bg-[#1F3834]'
          }`}
        >
          <LifeBuoy className="h-4 w-4 shrink-0" />
          Layanan Advokasi &amp; Helpdesk HIMKI
          {activeTiketCount > 0 && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                portalTab === 'helpdesk'
                  ? 'bg-white/25 text-current'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {activeTiketCount}
            </span>
          )}
        </button>
      </div>

      {portalTab === 'helpdesk' ? (
        <MemberHelpdeskSection member={member} dpdName={dpdName} />
      ) : (
        <>
          {/* BAGIAN ATAS: Ringkasan Status & Skor Kelengkapan + Pratinjau KTA Digital */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Kartu Ringkasan Status & Skor Kelengkapan */}
        <div className="card flex flex-col justify-between space-y-5 p-5 xl:col-span-6">
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <CompanyLogo url={member.logo_url} name={displayName} size={60} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold leading-tight text-[#08473F] dark:text-[#2DD4BF]">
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
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
                  <CheckCircle2 className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                  Skor Kelengkapan Data (18 Butir)
                </div>
                <span className="text-xl font-extrabold text-[#08473F] dark:text-[#2DD4BF]">
                  {completeness.score}%
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#132421]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${compBarCls}`}
                  style={{ width: `${completeness.score}%` }}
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
                  <CalendarClock className="h-3.5 w-3.5 text-[#0D6E62] dark:text-[#2DD4BF]" /> Masa Berlaku KTA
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

          {/* Riwayat Partisipasi Program Nasional (Read-only untuk Member) */}
          {riwayatPartisipasi.length > 0 && (
            <div className="border-t border-slate-100 pt-3 dark:border-[#1F3834]">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#08473F] dark:text-[#2DD4BF]">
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
                <h2 className="text-base font-bold text-[#08473F] dark:text-[#2DD4BF]">
                  Kartu Tanda Anggota (KTA) Digital
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Dilengkapi QR Code verifikasi publik resmi berbasis UUID perusahaan.
                </p>
              </div>
            </div>
            <a
              href={`/verify/${member.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#0D6E62]/25 px-2.5 py-1.5 text-xs font-semibold text-[#0D6E62] hover:bg-teal-50 dark:border-[#2DD4BF]/30 dark:text-[#2DD4BF] dark:hover:bg-[#1F3834]"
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

      {/* BAGIAN BAWAH: Form Pembaruan Profil Perusahaan 5 Tab */}
      <MemberSelfServiceForm
        member={member}
        dpdName={dpdName}
        userId={user?.id ?? ''}
        onSaved={(updated) => setMember(updated)}
      />
        </>
      )}

      {/* Kanvas asli 1000x707px tanpa transform untuk capture html2canvas */}
      <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
        <div ref={ktaCaptureRef} style={{ width: KTA_WIDTH, height: KTA_HEIGHT }}>
          <KtaCard {...cardProps} />
        </div>
      </div>
    </div>
  )
}
