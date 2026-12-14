import { useState } from 'react'
import {
  Award,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  Receipt,
  Trophy,
  Unlink,
  UserCheck,
  UserX,
} from 'lucide-react'
import Modal from '../Modal'
import { CompanyLogo, EksporBadge, formatUsd, IuranBadge, normalizeRiwayatPartisipasi, SkalaBadge, StatusBadge } from './MemberParts'
import { supabase } from '../../lib/supabase'
import { formatCompanyName } from '../../lib/formatCompany'
import { maskEmail, maskPhone } from '../../lib/mask'
import { safeHttpUrl } from '../../lib/smartFormat'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { useToast } from '../../context/ToastContext'
import type { Anggota } from '../../types/anggota'

function Item({ num, label, children }: { num: string; label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-[#F7F8F6]/70 p-3 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
      <dt className="text-[11px] font-bold uppercase tracking-wide text-[#08473F] dark:text-[#2DD4BF]">
        {num}. {label}
      </dt>
      <dd className="mt-1 break-words text-sm text-slate-800 dark:text-slate-100">{children || '-'}</dd>
    </div>
  )
}

const ExtLink = ({ href }: { href?: string | null }) => {
  const safe = safeHttpUrl(href)
  if (!safe) return <span>{href?.trim() || '-'}</span>
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-[#0D6E62] underline dark:text-[#2DD4BF]"
    >
      {href} <ExternalLink className="h-3 w-3 shrink-0" />
    </a>
  )
}

const formatIdr = (n?: number | null) =>
  n && n > 0 ? `Rp ${Math.round(n).toLocaleString('id-ID')}` : '-'

interface Props {
  member: Anggota
  dpdName: string
  onClose: () => void
  onOpenKta?: (member: Anggota) => void
  onAccountReset?: () => void
}

export default function MemberDetailModal({ member, dpdName, onClose, onOpenKta, onAccountReset }: Props) {
  const { profile } = useAuth()
  const { privacy } = useUI()
  const toast = useToast()
  const [opening, setOpening] = useState(false)
  const [confirmUnlink, setConfirmUnlink] = useState(false)
  const [unlinking, setUnlinking] = useState(false)

  const isSuperadmin = profile?.role === 'superadmin_dpp'
  const isAccountClaimed = Boolean(member.user_id)

  const handleResetAccountLink = async () => {
    if (!isSuperadmin || !member.user_id) return
    setUnlinking(true)
    const { error } = await supabase
      .from('anggota')
      .update({ user_id: null })
      .eq('id', member.id)
    setUnlinking(false)
    if (error) {
      toast.error(`Gagal mereset ikatan akun: ${error.message}`)
      return
    }
    setConfirmUnlink(false)
    toast.success('Ikatan akun portal mandiri berhasil direset. Perusahaan dapat mengaktivasi ulang dengan email PIC baru.')
    onAccountReset?.()
  }

  const docPath = member.dokumen_legalitas?.file_path || member.dokumen_legalitas_url
  const safeGdriveUrl = safeHttpUrl(member.dokumen_legalitas?.link_gdrive)
  const safeProductPhotos = (member.foto_produk_urls ?? [])
    .map((u) => safeHttpUrl(u))
    .filter((u): u is string => Boolean(u))
  const riwayatPartisipasi = normalizeRiwayatPartisipasi(member.riwayat_partisipasi)

  const openSignedFromBucket = async (path: string, primaryBucket: 'himki-dokumen' | 'himki-legalitas') => {
    setOpening(true)
    const win = window.open('', '_blank')
    const fallbackBucket = primaryBucket === 'himki-dokumen' ? 'himki-legalitas' : 'himki-dokumen'

    let res = await supabase.storage.from(primaryBucket).createSignedUrl(path, 3600)
    if (res.error || !res.data) {
      res = await supabase.storage.from(fallbackBucket).createSignedUrl(path, 3600)
    }

    setOpening(false)
    const safeSigned = safeHttpUrl(res.data?.signedUrl)
    if (res.error || !safeSigned) {
      win?.close()
      toast.error(`Gagal membuka dokumen: ${res.error?.message ?? 'URL tidak valid'}`)
      return
    }
    if (win) {
      win.opener = null
      win.location.href = safeSigned
    } else {
      window.location.href = safeSigned
    }
  }

  const openDoc = async () => {
    if (!docPath) return

    // Fallback bila data lama menyimpan URL penuh (http/https)
    const fullUrl = safeHttpUrl(docPath)
    if (fullUrl) {
      const dokMarker = '/himki-dokumen/'
      const legMarker = '/himki-legalitas/'
      const dokIdx = fullUrl.indexOf(dokMarker)
      const legIdx = fullUrl.indexOf(legMarker)
      if (dokIdx >= 0 || legIdx >= 0) {
        const bucket = dokIdx >= 0 ? 'himki-dokumen' : 'himki-legalitas'
        const marker = dokIdx >= 0 ? dokMarker : legMarker
        const rawSubpath = fullUrl.slice((dokIdx >= 0 ? dokIdx : legIdx) + marker.length).split('?')[0]
        await openSignedFromBucket(decodeURIComponent(rawSubpath), bucket)
        return
      }
      window.open(fullUrl, '_blank', 'noopener,noreferrer')
      return
    }

    // Coba bucket privat 'himki-dokumen' lebih dulu jika path diawali legalitas/, fallback ke 'himki-legalitas'
    const primaryBucket = docPath.startsWith('legalitas/') ? 'himki-dokumen' : 'himki-legalitas'
    await openSignedFromBucket(docPath, primaryBucket)
  }

  const showEmail = (v?: string | null) => (!v ? '-' : privacy ? maskEmail(v) : v)
  const showPhone = (v?: string | null) => (!v ? '-' : privacy ? maskPhone(v) : v)

  const bidang = member.bidang_usaha
  const formatBidangGroup = (arr?: string[], other?: string) => {
    const items = [...(arr ?? []), ...(other?.trim() ? [other.trim()] : [])]
    return items.length > 0 ? items.join(', ') : '-'
  }

  const pasarDalam =
    typeof member.pasar_dalam_negeri_persen === 'number'
      ? member.pasar_dalam_negeri_persen
      : member.is_ekspor
        ? 50
        : 100
  const pasarLuar =
    typeof member.pasar_luar_negeri_persen === 'number'
      ? member.pasar_luar_negeri_persen
      : member.is_ekspor
        ? 50
        : 0

  return (
    <Modal
      title="Detail Lengkap Anggota (Formulir Resmi HIMKI)"
      onClose={onClose}
      wide
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#1F3834]"
          >
            Tutup
          </button>
          {onOpenKta && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenKta(member)
              }}
              className="btn-primary"
            >
              <Award className="h-4 w-4" />
              Cetak / Lihat KTA
            </button>
          )}
        </>
      }
    >
      {/* Header Perusahaan */}
      <div className="mb-5 flex flex-wrap items-center gap-4 border-b border-slate-200 pb-4 dark:border-[#1F3834]">
        <CompanyLogo url={member.logo_url} name={member.nama_perusahaan} size={64} />
        <div className="min-w-0 flex-1">
          <div className="text-lg font-extrabold text-[#08473F] dark:text-[#2DD4BF]">
            {formatCompanyName(member.nama_perusahaan, member.badan_usaha)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            No. Anggota: <strong className="font-mono text-slate-700 dark:text-slate-200">{member.nomor_anggota}</strong> · {dpdName}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <SkalaBadge value={member.skala_usaha} />
            <StatusBadge value={member.status_keanggotaan} />
            <EksporBadge isEkspor={member.is_ekspor} />
            <IuranBadge status={member.status_iuran} tahun={member.tahun_iuran_terakhir} />
            {isAccountClaimed ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-500/15 dark:text-emerald-300">
                <UserCheck className="h-3 w-3" /> Sudah Aktivasi Akun
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <UserX className="h-3 w-3" /> Belum Aktivasi
              </span>
            )}
          </div>
          {isSuperadmin && isAccountClaimed && (
            <div className="mt-2">
              {!confirmUnlink ? (
                <button
                  type="button"
                  onClick={() => setConfirmUnlink(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                >
                  <Unlink className="h-3 w-3" /> Reset Ikatan Akun
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
                  <span>Lepaskan ikatan akun portal mandiri perusahaan ini?</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={unlinking}
                      onClick={() => void handleResetAccountLink()}
                      className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                    >
                      {unlinking && <Loader2 className="h-3 w-3 animate-spin" />}
                      Ya, Reset
                    </button>
                    <button
                      type="button"
                      disabled={unlinking}
                      onClick={() => setConfirmUnlink(false)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Ringkasan Keaktifan Organisasi, Iuran & Partisipasi Program Nasional */}
      <div className="mb-5 rounded-xl border border-[#0D6E62]/20 bg-teal-50/40 p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/80">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5 dark:border-[#1F3834]">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
            <Trophy className="h-4 w-4 text-[#D4A338]" />
            Keaktifan Organisasi &amp; Partisipasi Program HIMKI
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Receipt className="h-3.5 w-3.5 text-slate-400" />
            <IuranBadge status={member.status_iuran} tahun={member.tahun_iuran_terakhir} />
          </div>
        </div>

        <div className="mt-3">
          {riwayatPartisipasi.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {riwayatPartisipasi.map((p) => (
                <div
                  key={p.id}
                  className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[#D4A338]/35 bg-white px-2.5 py-1.5 text-xs shadow-sm dark:border-[#D4A338]/30 dark:bg-[#132421]"
                >
                  <span className="font-bold text-[#08473F] dark:text-[#2DD4BF]">{p.kategori}</span>
                  <span className="rounded bg-[#D4A338]/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#7E5918] dark:text-[#EED48E]">
                    {p.tahun}
                  </span>
                  {p.keterangan && (
                    <span className="text-slate-600 dark:text-slate-300">· {p.keterangan}</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Belum ada catatan partisipasi pameran atau program nasional HIMKI (IFEX, TEI, HIMKI Academy, Bootcamp, Kurasi LPEI, dll.).
            </p>
          )}
        </div>
      </div>

      {/* 18 Butir Informasi Terstruktur */}
      <dl className="grid gap-3 sm:grid-cols-2">
        <Item num="1" label="Nama Perusahaan & Badan Usaha">
          <strong>{formatCompanyName(member.nama_perusahaan, member.badan_usaha)}</strong> ({member.badan_usaha})
        </Item>

        <Item num="2" label="Status Badan Usaha">
          {member.status_badan_usaha && member.status_badan_usaha.length > 0
            ? member.status_badan_usaha.join(', ')
            : '-'}
        </Item>

        <Item num="3" label="Tahun Berdiri">
          {member.tahun_berdiri ?? '-'}
        </Item>

        <Item num="5" label="Nomor NPWP">
          <span className="font-mono">{member.nomor_npwp || '-'}</span>
        </Item>

        <div className="sm:col-span-2">
          <Item num="4" label="Alamat Kantor, Pabrik & Showroom">
            <div className="grid gap-3 pt-1 text-xs md:grid-cols-3">
              <div>
                <div className="font-bold text-slate-700 dark:text-slate-200">Office (Kantor)</div>
                <div className="mt-0.5">{member.alamat_lengkap}</div>
                <div className="text-slate-500">{member.kota_kabupaten}</div>
                <div className="mt-1">Email: {showEmail(member.email_utama)}</div>
                <div>Telp: {showPhone(member.telepon_pic)}</div>
                {member.fax_kantor && <div>Fax: {member.fax_kantor}</div>}
                <div>Website: <ExtLink href={member.website_url} /></div>
                <div>Link Katalog: <ExtLink href={member.katalog_url} /></div>
              </div>
              <div>
                <div className="font-bold text-slate-700 dark:text-slate-200">Factory (Pabrik)</div>
                {member.alamat_pabrik?.alamat ? (
                  <>
                    <div className="mt-0.5">{member.alamat_pabrik.alamat}</div>
                    {member.alamat_pabrik.email && <div>Email: {showEmail(member.alamat_pabrik.email)}</div>}
                    {member.alamat_pabrik.telp && <div>Telp: {showPhone(member.alamat_pabrik.telp)}</div>}
                    {member.alamat_pabrik.fax && <div>Fax: {member.alamat_pabrik.fax}</div>}
                    {member.alamat_pabrik.website && <div>Web: <ExtLink href={member.alamat_pabrik.website} /></div>}
                  </>
                ) : (
                  <div className="mt-0.5 text-slate-400">Belum diisi</div>
                )}
              </div>
              <div>
                <div className="font-bold text-slate-700 dark:text-slate-200">Showroom</div>
                {member.alamat_showroom?.alamat ? (
                  <>
                    <div className="mt-0.5">{member.alamat_showroom.alamat}</div>
                    {member.alamat_showroom.telp && <div>Telp: {showPhone(member.alamat_showroom.telp)}</div>}
                    {member.alamat_showroom.fax && <div>Fax: {member.alamat_showroom.fax}</div>}
                  </>
                ) : (
                  <div className="mt-0.5 text-slate-400">Belum diisi</div>
                )}
              </div>
            </div>
          </Item>
        </div>

        <div className="sm:col-span-2">
          <Item num="6" label="Alamat NPWP">
            {member.alamat_npwp || '-'}
          </Item>
        </div>

        <Item num="7" label="Pemilik / Owner">
          <div>{member.nama_owner || '-'}</div>
          {member.no_hp_owner && <div className="text-xs text-slate-500">HP: {showPhone(member.no_hp_owner)}</div>}
        </Item>

        <Item num="8" label="Penanggung Jawab / PIC">
          <div>{member.nama_pic}</div>
          <div className="text-xs text-slate-500">HP: {showPhone(member.telepon_pic)}</div>
        </Item>

        <div className="sm:col-span-2">
          <Item num="9" label="Total Omset Perusahaan (Rupiah / Tahun)">
            <strong className="text-[#0D6E62] dark:text-[#2DD4BF]">{formatIdr(member.omset_tahunan_idr)}</strong>
          </Item>
        </div>

        <div className="sm:col-span-2">
          <Item num="10" label="Bidang Usaha / Industri">
            <div className="grid gap-2 pt-1 text-xs sm:grid-cols-3">
              <div><strong>A. Furniture:</strong> {formatBidangGroup(bidang?.furniture, bidang?.furniture_lainnya)}</div>
              <div><strong>B. Kerajinan:</strong> {formatBidangGroup(bidang?.kerajinan, bidang?.kerajinan_lainnya)}</div>
              <div><strong>C. Pendukung:</strong> {formatBidangGroup(bidang?.pendukung, bidang?.pendukung_lainnya)}</div>
            </div>
          </Item>
        </div>

        <div className="sm:col-span-2">
          <Item num="11" label="Produk yang Dihasilkan & Merek">
            <div className="grid gap-2 pt-1 text-xs sm:grid-cols-2">
              <div><strong>Mebel:</strong> {member.produk_detail?.mebel || '-'}</div>
              <div><strong>Kerajinan:</strong> {member.produk_detail?.kerajinan || '-'}</div>
              <div><strong>Produk Lainnya:</strong> {member.produk_detail?.lainnya || '-'}</div>
              <div><strong>Merek:</strong> {member.merek_produk || '-'}</div>
            </div>
          </Item>
        </div>

        <div className="sm:col-span-2">
          <Item num="12" label="Kebutuhan Bahan Baku">
            <div className="grid gap-2 pt-1 text-xs sm:grid-cols-3">
              <div><strong>Kayu:</strong> {member.kebutuhan_bahan_baku?.kayu_m3 || '-'}</div>
              <div><strong>Rotan:</strong> {member.kebutuhan_bahan_baku?.rotan_ton || '-'}</div>
              <div><strong>Bambu:</strong> {member.kebutuhan_bahan_baku?.bambu || '-'}</div>
              <div><strong>Metal/Besi:</strong> {member.kebutuhan_bahan_baku?.metal_besi || '-'}</div>
              <div><strong>Panel Board:</strong> {member.kebutuhan_bahan_baku?.panel_board || '-'}</div>
              <div>
                <strong>Lainnya:</strong>{' '}
                {member.kebutuhan_bahan_baku?.lainnya_nama
                  ? `${member.kebutuhan_bahan_baku.lainnya_nama} (${member.kebutuhan_bahan_baku.lainnya_jumlah || '-'})`
                  : '-'}
              </div>
            </div>
          </Item>
        </div>

        <Item num="13" label="Kapasitas Produksi">
          <div className="text-xs">
            <strong>{member.kapasitas_pcs_bulan ? member.kapasitas_pcs_bulan.toLocaleString('id-ID') : 0}</strong> pcs/bulan ·{' '}
            <strong>{member.kapasitas_container_bulan ?? 0}</strong> Container/bulan
          </div>
        </Item>

        <Item num="14" label="Jumlah Tenaga Kerja">
          <div className="text-xs">
            Tetap: <strong>{member.tenaga_kerja_tetap ?? 0}</strong> orang · Tidak Tetap:{' '}
            <strong>{member.tenaga_kerja_tidak_tetap ?? 0}</strong> orang
          </div>
        </Item>

        <div className="sm:col-span-2">
          <Item num="15" label="Orientasi Pasar & Ekspor">
            <div className="space-y-2 pt-1 text-xs">
              <div>
                Dalam Negeri: <strong>{pasarDalam}%</strong> · Luar Negeri (Ekspor): <strong>{pasarLuar}%</strong>
              </div>
              {member.is_ekspor === true && pasarLuar > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <div className="text-slate-500">Rata-rata Nilai Ekspor / Tahun</div>
                    <div className="text-sm font-bold text-[#0D6E62] dark:text-[#2DD4BF]">
                      {formatUsd(member.nilai_ekspor_usd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Negara Tujuan Ekspor</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {member.negara_tujuan_ekspor && member.negara_tujuan_ekspor.length > 0
                        ? member.negara_tujuan_ekspor.map((c) => (
                            <span key={c} className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium ring-1 ring-slate-200 dark:bg-[#132421] dark:ring-[#1F3834]">
                              {c}
                            </span>
                          ))
                        : '-'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Item>
        </div>

        <div className="sm:col-span-2">
          <Item num="16" label="Kelengkapan Dokumen Legalitas Perusahaan">
            <div className="space-y-2 pt-1">
              {member.dokumen_legalitas?.checklist && member.dokumen_legalitas.checklist.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {member.dokumen_legalitas.checklist.map((doc) => (
                    <span
                      key={doc}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="h-3 w-3" /> {doc}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-400">Checklist dokumen belum diisi</div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {docPath && (
                  <button onClick={() => void openDoc()} disabled={opening} className="btn-primary py-2 text-xs">
                    {opening ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                    Buka Berkas Legalitas
                  </button>
                )}
                {safeGdriveUrl && (
                  <a
                    href={safeGdriveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D6E62]/30 bg-white px-3 py-2 text-xs font-semibold text-[#0D6E62] hover:bg-teal-50 dark:border-[#2DD4BF]/30 dark:bg-[#132421] dark:text-[#2DD4BF]"
                  >
                    <FolderOpen className="h-3.5 w-3.5" /> Buka Folder Google Drive
                  </a>
                )}
              </div>
            </div>
          </Item>
        </div>

        <div className="sm:col-span-2">
          <Item num="17" label="Sertifikat yang Dimiliki Perusahaan">
            {member.sertifikat_dimiliki && member.sertifikat_dimiliki.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {member.sertifikat_dimiliki.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-[#D4A338]/20 px-2.5 py-0.5 text-xs font-semibold text-[#7E5918] dark:bg-[#D4A338]/25 dark:text-[#EED48E]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            ) : (
              '-'
            )}
          </Item>
        </div>

        <div className="sm:col-span-2">
          <Item num="18" label="Foto Produk Perusahaan">
            {safeProductPhotos.length > 0 ? (
              <div className="mt-1 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {safeProductPhotos.map((url, idx) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:opacity-90 dark:border-[#1F3834]"
                  >
                    <img src={url} alt={`Foto produk ${idx + 1}`} className="h-28 w-full object-cover" />
                  </a>
                ))}
              </div>
            ) : (
              <span className="text-xs text-slate-400">Belum ada foto produk diunggah</span>
            )}
          </Item>
        </div>
      </dl>
    </Modal>
  )
}
