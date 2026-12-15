import { useState } from 'react'
import type { ChangeEvent, FormEvent, KeyboardEvent, ReactNode } from 'react'
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Copy,
  Factory,
  FileCheck2,
  Globe,
  ImagePlus,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import Modal from '../Modal'
import { CompanyLogo, IuranBadge, normalizeRiwayatPartisipasi } from './MemberParts'
import { supabase } from '../../lib/supabase'
import { formatCompanyName } from '../../lib/formatCompany'
import {
  compressLogoImage,
  compressProductPhoto,
  formatFileSize,
} from '../../lib/imageCompress'
import type { CompressedLogoResult } from '../../lib/imageCompress'
import {
  formatCompanyInput,
  formatNpwp,
  isValidWebUrl,
  normalizeUrl,
} from '../../lib/smartFormat'
import { addYears, parseDateOnly, toIsoDate } from '../../lib/kta'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { logAuditActivity } from '../../utils/auditLogger'
import {
  BADAN_USAHA,
  BIDANG_FURNITURE_OPTIONS,
  BIDANG_KERAJINAN_OPTIONS,
  BIDANG_PENDUKUNG_OPTIONS,
  DOKUMEN_LEGALITAS_OPTIONS,
  NEGARA_EKSPOR_POPULER,
  PROGRAM_PARTISIPASI_OPTIONS,
  SERTIFIKAT_OPTIONS,
  SKALA_USAHA,
  STATUS_BADAN_USAHA_OPTIONS,
  STATUS_IURAN,
  STATUS_KEANGGOTAAN,
} from '../../types/anggota'
import type {
  AlamatPabrik,
  AlamatShowroom,
  Anggota,
  AnggotaInput,
  BadanUsaha,
  BidangUsahaJson,
  DokumenLegalitasJson,
  KebutuhanBahanBakuJson,
  ProdukDetailJson,
  RiwayatPartisipasiItem,
  SkalaUsaha,
  StatusIuran,
  StatusKeanggotaan,
} from '../../types/anggota'
import type { Dpd } from '../../types'

const MAX_LOGO_SOURCE = 10 * 1024 * 1024
const MAX_DOC_PDF = 500 * 1024
const MAX_PRODUCT_PHOTOS = 4
const IMG_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

type TabKey = 'profil' | 'alamat' | 'pimpinan' | 'bidang' | 'dokumen' | 'organisasi'

const TABS: { key: TabKey; label: string; short: string; icon: typeof Building2 }[] = [
  { key: 'profil', label: '1. Profil & Legalitas', short: 'Profil', icon: Building2 },
  { key: 'alamat', label: '2. Alamat Kantor & Pabrik', short: 'Alamat', icon: MapPin },
  { key: 'pimpinan', label: '3. Pimpinan & Pasar', short: 'Pimpinan', icon: Users },
  { key: 'bidang', label: '4. Bidang & Kapasitas', short: 'Bidang', icon: Factory },
  { key: 'dokumen', label: '5. Dokumen & Foto', short: 'Dokumen', icon: FileCheck2 },
  { key: 'organisasi', label: '6. Program & Iuran', short: 'Program', icon: Trophy },
]

interface CoreForm {
  nomor_anggota: string
  nama_perusahaan: string
  badan_usaha: BadanUsaha | ''
  skala_usaha: SkalaUsaha | ''
  dpd_id: string
  status_keanggotaan: StatusKeanggotaan | ''
  tahun_berdiri: string
  nomor_npwp: string
  alamat_npwp: string
  tanggal_terbit_kta: string
  berlaku_sampai: string
  // Kantor
  alamat_lengkap: string
  kota_kabupaten: string
  email_utama: string
  website_url: string
  katalog_url: string
  telepon_pic: string
  fax_kantor: string
  // Pimpinan
  nama_owner: string
  no_hp_owner: string
  nama_pic: string
}

type Errors = Partial<
  Record<keyof CoreForm | 'logo' | 'doc' | 'link_gdrive' | 'pabrik_website' | 'tahun_iuran_terakhir', string>
>

const URL_ERROR = 'Alamat tidak valid (contoh: namaperusahaan.com)'

function isPlaceholderOrEmpty(value?: string | null): boolean {
  if (!value) return true
  const v = value.trim().toLowerCase()
  return !v || v === '-' || v === '–' || v === '—' || v === 'n/a' || v === 'na' || v === 'null'
}

const FIELD_TAB_MAP: Partial<Record<keyof Errors, TabKey>> = {
  nomor_anggota: 'profil',
  nama_perusahaan: 'profil',
  badan_usaha: 'profil',
  skala_usaha: 'profil',
  dpd_id: 'profil',
  status_keanggotaan: 'profil',
  tahun_berdiri: 'profil',
  tanggal_terbit_kta: 'profil',
  berlaku_sampai: 'profil',
  logo: 'profil',
  alamat_lengkap: 'alamat',
  kota_kabupaten: 'alamat',
  email_utama: 'alamat',
  website_url: 'alamat',
  katalog_url: 'alamat',
  pabrik_website: 'alamat',
  telepon_pic: 'pimpinan',
  nama_pic: 'pimpinan',
  doc: 'dokumen',
  link_gdrive: 'dokumen',
  tahun_iuran_terakhir: 'organisasi',
}

function validate(f: CoreForm, linkGdrive: string, pabrikWebsite: string, tahunIuran: string): Errors {
  const e: Errors = {}
  // Hanya Nama Perusahaan dan Wilayah DPD yang wajib diisi
  if (!f.nama_perusahaan.trim()) e.nama_perusahaan = 'Nama perusahaan wajib diisi'
  if (!f.dpd_id.trim()) e.dpd_id = 'Pilih DPD'

  // Validasi format hanya dijalankan jika benar-benar diisi (bukan kosong / placeholder "-", "–", "N/A")
  if (!isPlaceholderOrEmpty(f.tahun_berdiri)) {
    const yr = Number(f.tahun_berdiri)
    if (!/^\d{4}$/.test(f.tahun_berdiri.trim()) || yr < 1900 || yr > 2100) {
      e.tahun_berdiri = 'Masukkan tahun 4 digit yang valid'
    }
  }
  if (!isPlaceholderOrEmpty(f.email_utama) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email_utama.trim())) {
    e.email_utama = 'Format email tidak valid'
  }
  if (!isPlaceholderOrEmpty(f.telepon_pic)) {
    const digits = f.telepon_pic.replace(/\D/g, '')
    if (!/^[0-9+\-\s()]+$/.test(f.telepon_pic) || digits.length < 8 || digits.length > 15) {
      e.telepon_pic = 'Nomor telepon tidak valid (8-15 digit)'
    }
  }
  if (!isPlaceholderOrEmpty(f.website_url) && !isValidWebUrl(normalizeUrl(f.website_url))) e.website_url = URL_ERROR
  if (!isPlaceholderOrEmpty(f.katalog_url) && !isValidWebUrl(normalizeUrl(f.katalog_url))) e.katalog_url = URL_ERROR
  if (!isPlaceholderOrEmpty(pabrikWebsite) && !isValidWebUrl(normalizeUrl(pabrikWebsite))) e.pabrik_website = URL_ERROR
  if (!isPlaceholderOrEmpty(linkGdrive) && !isValidWebUrl(normalizeUrl(linkGdrive))) e.link_gdrive = URL_ERROR
  if (f.tanggal_terbit_kta && !parseDateOnly(f.tanggal_terbit_kta)) e.tanggal_terbit_kta = 'Tanggal tidak valid'
  if (f.berlaku_sampai && !parseDateOnly(f.berlaku_sampai)) e.berlaku_sampai = 'Tanggal tidak valid'
  else if (f.tanggal_terbit_kta && f.berlaku_sampai && f.berlaku_sampai < f.tanggal_terbit_kta) {
    e.berlaku_sampai = 'Tanggal berlaku harus setelah tanggal terbit'
  }
  if (!isPlaceholderOrEmpty(tahunIuran)) {
    const yr = Number(tahunIuran)
    if (!/^\d{4}$/.test(tahunIuran.trim()) || yr < 1990 || yr > 2100) {
      e.tahun_iuran_terakhir = 'Masukkan tahun iuran 4 digit yang valid'
    }
  }
  return e
}

function Field({
  label,
  error,
  children,
  full,
}: {
  label: string
  error?: string
  children: ReactNode
  full?: boolean
}) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}

function SectionCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F7F8F6]/70 p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 dark:border-[#1F3834]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  )
}

function buildKategoriSummary(p: ProdukDetailJson, merek: string): string | null {
  const parts = [p.mebel.trim(), p.kerajinan.trim(), p.lainnya.trim()].filter(Boolean)
  if (parts.length === 0 && !merek.trim()) return null
  const base = parts.join(' · ')
  if (!base) return merek.trim()
  return merek.trim() ? `${base} (${merek.trim()})` : base
}

interface Props {
  member: Anggota | null
  dpds: Dpd[]
  onClose: () => void
  onSaved: () => void
}

export default function MemberFormModal({ member, dpds, onClose, onSaved }: Props) {
  const { profile } = useAuth()
  const toast = useToast()
  const isAdminDpd = profile?.role === 'admin_dpd'
  const lockedDpd = isAdminDpd ? (profile?.dpd_id ?? '') : ''

  const [activeTab, setActiveTab] = useState<TabKey>('profil')

  // Core flat fields
  const [f, setF] = useState<CoreForm>({
    nomor_anggota: member?.nomor_anggota ?? '',
    nama_perusahaan: member?.nama_perusahaan ?? '',
    badan_usaha: member?.badan_usaha ?? '',
    skala_usaha: member?.skala_usaha ?? '',
    dpd_id: lockedDpd || member?.dpd_id || '',
    status_keanggotaan: member?.status_keanggotaan ?? 'Pending Verifikasi',
    tahun_berdiri: member?.tahun_berdiri ? String(member.tahun_berdiri) : '',
    nomor_npwp: member?.nomor_npwp ?? '',
    alamat_npwp: member?.alamat_npwp ?? '',
    tanggal_terbit_kta: member?.tanggal_terbit_kta?.slice(0, 10) ?? '',
    berlaku_sampai: member?.berlaku_sampai?.slice(0, 10) ?? '',
    alamat_lengkap: member?.alamat_lengkap ?? '',
    kota_kabupaten: member?.kota_kabupaten ?? '',
    email_utama: member?.email_utama ?? '',
    website_url: member?.website_url ?? '',
    katalog_url: member?.katalog_url ?? '',
    telepon_pic: member?.telepon_pic ?? '',
    fax_kantor: member?.fax_kantor ?? '',
    nama_owner: member?.nama_owner ?? '',
    no_hp_owner: member?.no_hp_owner ?? '',
    nama_pic: member?.nama_pic ?? '',
  })
  const [berlakuTouched, setBerlakuTouched] = useState(Boolean(member?.berlaku_sampai))

  // Tab 1: Status Badan Usaha (Butir 2)
  const [statusBadanUsaha, setStatusBadanUsaha] = useState<string[]>(member?.status_badan_usaha ?? [])

  // Tab 2: Pabrik & Showroom (Butir 4)
  const [pabrik, setPabrik] = useState<AlamatPabrik>({
    alamat: member?.alamat_pabrik?.alamat ?? '',
    email: member?.alamat_pabrik?.email ?? '',
    website: member?.alamat_pabrik?.website ?? '',
    telp: member?.alamat_pabrik?.telp ?? '',
    fax: member?.alamat_pabrik?.fax ?? '',
  })
  const [showroom, setShowroom] = useState<AlamatShowroom>({
    alamat: member?.alamat_showroom?.alamat ?? '',
    telp: member?.alamat_showroom?.telp ?? '',
    fax: member?.alamat_showroom?.fax ?? '',
  })

  // Tab 3: Omset & Pasar (Butir 9 & 15)
  const [omsetIdr, setOmsetIdr] = useState<number>(Number(member?.omset_tahunan_idr ?? 0) || 0)
  const initialLuar =
    typeof member?.pasar_luar_negeri_persen === 'number'
      ? Math.min(100, Math.max(0, member.pasar_luar_negeri_persen))
      : member?.is_ekspor
        ? 50
        : 0
  const [pasarLuar, setPasarLuar] = useState<number>(initialLuar)
  const [pasarDalam, setPasarDalam] = useState<number>(
    typeof member?.pasar_dalam_negeri_persen === 'number'
      ? Math.min(100, Math.max(0, member.pasar_dalam_negeri_persen))
      : 100 - initialLuar,
  )
  const isEkspor = pasarLuar > 0
  const [negaraTujuan, setNegaraTujuan] = useState<string[]>(member?.negara_tujuan_ekspor ?? [])
  const [customNegara, setCustomNegara] = useState('')
  const [nilaiEksporUsd, setNilaiEksporUsd] = useState<number>(Number(member?.nilai_ekspor_usd ?? 0) || 0)

  // Tab 4: Bidang Usaha, Produk, Bahan Baku, Kapasitas, Tenaga Kerja (Butir 10–14)
  const [bidang, setBidang] = useState<BidangUsahaJson>({
    furniture: member?.bidang_usaha?.furniture ?? [],
    furniture_lainnya: member?.bidang_usaha?.furniture_lainnya ?? '',
    kerajinan: member?.bidang_usaha?.kerajinan ?? [],
    kerajinan_lainnya: member?.bidang_usaha?.kerajinan_lainnya ?? '',
    pendukung: member?.bidang_usaha?.pendukung ?? [],
    pendukung_lainnya: member?.bidang_usaha?.pendukung_lainnya ?? '',
  })
  const [produkDetail, setProdukDetail] = useState<ProdukDetailJson>({
    mebel: member?.produk_detail?.mebel ?? '',
    kerajinan: member?.produk_detail?.kerajinan ?? '',
    lainnya: member?.produk_detail?.lainnya ?? '',
  })
  const [merekProduk, setMerekProduk] = useState(member?.merek_produk ?? '')
  const [bahanBaku, setBahanBaku] = useState<KebutuhanBahanBakuJson>({
    kayu_m3: member?.kebutuhan_bahan_baku?.kayu_m3 ?? '',
    rotan_ton: member?.kebutuhan_bahan_baku?.rotan_ton ?? '',
    bambu: member?.kebutuhan_bahan_baku?.bambu ?? '',
    metal_besi: member?.kebutuhan_bahan_baku?.metal_besi ?? '',
    panel_board: member?.kebutuhan_bahan_baku?.panel_board ?? '',
    lainnya_nama: member?.kebutuhan_bahan_baku?.lainnya_nama ?? '',
    lainnya_jumlah: member?.kebutuhan_bahan_baku?.lainnya_jumlah ?? '',
  })
  const [kapasitasPcs, setKapasitasPcs] = useState(
    member?.kapasitas_pcs_bulan ? String(member.kapasitas_pcs_bulan) : '',
  )
  const [kapasitasContainer, setKapasitasContainer] = useState(
    member?.kapasitas_container_bulan ? String(member.kapasitas_container_bulan) : '',
  )
  const [tkTetap, setTkTetap] = useState(
    member?.tenaga_kerja_tetap ? String(member.tenaga_kerja_tetap) : '',
  )
  const [tkTidakTetap, setTkTidakTetap] = useState(
    member?.tenaga_kerja_tidak_tetap ? String(member.tenaga_kerja_tidak_tetap) : '',
  )

  // Tab 5: Dokumen Legalitas, Sertifikat, Foto Produk (Butir 16–18)
  const [dokChecklist, setDokChecklist] = useState<string[]>(member?.dokumen_legalitas?.checklist ?? [])
  const [linkGdrive, setLinkGdrive] = useState(member?.dokumen_legalitas?.link_gdrive ?? '')
  const [legalFile, setLegalFile] = useState<File | null>(null)
  const [compressingDoc, setCompressingDoc] = useState(false)

  const [sertifikat, setSertifikat] = useState<string[]>(member?.sertifikat_dimiliki ?? [])
  const [customSertifikat, setCustomSertifikat] = useState('')

  const [existingPhotos, setExistingPhotos] = useState<string[]>(member?.foto_produk_urls ?? [])
  const [newPhotos, setNewPhotos] = useState<{ file: File; previewUrl: string; sizeText: string }[]>([])
  const [compressingPhoto, setCompressingPhoto] = useState(false)

  // Tab 6: Keaktifan Organisasi, Status Iuran & Partisipasi Program HIMKI
  const [statusIuran, setStatusIuran] = useState<StatusIuran>(member?.status_iuran ?? 'Belum Terdata')
  const [tahunIuran, setTahunIuran] = useState(
    member?.tahun_iuran_terakhir ? String(member.tahun_iuran_terakhir) : '',
  )
  const [riwayatPartisipasi, setRiwayatPartisipasi] = useState<RiwayatPartisipasiItem[]>(() =>
    normalizeRiwayatPartisipasi(member?.riwayat_partisipasi),
  )
  const [progKategori, setProgKategori] = useState<string>(PROGRAM_PARTISIPASI_OPTIONS[0])
  const [progTahun, setProgTahun] = useState<string>(String(new Date().getFullYear()))
  const [progKeterangan, setProgKeterangan] = useState('')

  // Logo
  const [logoInfo, setLogoInfo] = useState<CompressedLogoResult | null>(null)
  const [compressingLogo, setCompressingLogo] = useState(false)

  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)

  const set = <K extends keyof CoreForm>(k: K, v: CoreForm[K]) => setF((p) => ({ ...p, [k]: v }))
  const bind = (k: keyof CoreForm) => ({
    value: f[k],
    onChange: (e: { target: { value: string } }) => set(k, e.target.value as never),
  })

  const toggleInList = (list: string[], val: string) =>
    list.includes(val) ? list.filter((x) => x !== val) : [...list, val]

  const handlePasarDalamChange = (val: string) => {
    const clean = val.replace(/\D/g, '')
    const num = clean === '' ? 0 : Math.min(100, Math.max(0, Number(clean)))
    setPasarDalam(num)
    const luar = 100 - num
    setPasarLuar(luar)
    if (luar <= 0) {
      setNegaraTujuan([])
      setNilaiEksporUsd(0)
    }
  }

  const handlePasarLuarChange = (val: string) => {
    const clean = val.replace(/\D/g, '')
    const num = clean === '' ? 0 : Math.min(100, Math.max(0, Number(clean)))
    setPasarLuar(num)
    setPasarDalam(100 - num)
    if (num <= 0) {
      setNegaraTujuan([])
      setNilaiEksporUsd(0)
    }
  }

  const addCustomNegara = () => {
    const clean = customNegara.trim()
    if (!clean) return
    if (!negaraTujuan.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setNegaraTujuan((prev) => [...prev, clean])
    }
    setCustomNegara('')
  }

  const addCustomSertifikat = () => {
    const clean = customSertifikat.trim()
    if (!clean) return
    if (!sertifikat.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSertifikat((prev) => [...prev, clean])
    }
    setCustomSertifikat('')
  }

  const addPartisipasiProgram = () => {
    const tahunNum = Number(progTahun.trim())
    if (!/^\d{4}$/.test(progTahun.trim()) || tahunNum < 1990 || tahunNum > 2100) {
      toast.error('Masukkan tahun partisipasi 4 digit yang valid (contoh: 2026).')
      return
    }
    const item: RiwayatPartisipasiItem = {
      id: crypto.randomUUID(),
      kategori: progKategori,
      tahun: tahunNum,
      keterangan: progKeterangan.trim(),
    }
    setRiwayatPartisipasi((prev) =>
      [item, ...prev].sort((a, b) => b.tahun - a.tahun || a.kategori.localeCompare(b.kategori)),
    )
    setProgKeterangan('')
  }

  const handleLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setLogoInfo(null)
    if (!file) {
      setErrors((p) => ({ ...p, logo: undefined }))
      return
    }
    if (!IMG_TYPES[file.type]) {
      setErrors((p) => ({ ...p, logo: 'Logo harus berformat PNG, JPG, atau WebP.' }))
      return
    }
    if (file.size > MAX_LOGO_SOURCE) {
      setErrors((p) => ({ ...p, logo: 'Ukuran file gambar mentah maksimal 10MB.' }))
      return
    }
    setCompressingLogo(true)
    setErrors((p) => ({ ...p, logo: undefined }))
    try {
      const compressed = await compressLogoImage(file, 400, 0.85)
      setLogoInfo(compressed)
    } catch (err) {
      setErrors((p) => ({ ...p, logo: err instanceof Error ? err.message : 'Gagal mengompres logo.' }))
    } finally {
      setCompressingLogo(false)
    }
  }

  const handleLegalDocChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    if (!file) {
      setLegalFile(null)
      setErrors((p) => ({ ...p, doc: undefined }))
      return
    }
    if (file.type === 'application/pdf') {
      if (file.size > MAX_DOC_PDF) {
        const msg = `Ukuran PDF (${formatFileSize(file.size)}) melebihi batas 500 KB. Silakan kompres PDF terlebih dahulu.`
        setLegalFile(null)
        setErrors((p) => ({ ...p, doc: msg }))
        toast.error(msg)
        return
      }
      setLegalFile(file)
      setErrors((p) => ({ ...p, doc: undefined }))
      return
    }
    if (IMG_TYPES[file.type]) {
      setCompressingDoc(true)
      setErrors((p) => ({ ...p, doc: undefined }))
      try {
        const compressed = await compressProductPhoto(file, 1000, 0.8)
        setLegalFile(compressed.file)
      } catch (err) {
        setErrors((p) => ({ ...p, doc: err instanceof Error ? err.message : 'Gagal mengompres scan dokumen.' }))
      } finally {
        setCompressingDoc(false)
      }
      return
    }
    setErrors((p) => ({ ...p, doc: 'Berkas legalitas harus PDF (maks 500 KB) atau gambar JPG/PNG/WebP.' }))
  }

  const handleProductPhotosChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return
    const remaining = MAX_PRODUCT_PHOTOS - (existingPhotos.length + newPhotos.length)
    if (remaining <= 0) {
      toast.error(`Maksimal ${MAX_PRODUCT_PHOTOS} foto produk unggulan.`)
      return
    }
    const slice = files.slice(0, remaining)
    setCompressingPhoto(true)
    try {
      const processed: { file: File; previewUrl: string; sizeText: string }[] = []
      for (const file of slice) {
        if (!IMG_TYPES[file.type]) {
          toast.error(`${file.name}: hanya mendukung JPG, PNG, atau WebP.`)
          continue
        }
        const res = await compressProductPhoto(file, 1000, 0.8)
        processed.push({
          file: res.file,
          previewUrl: URL.createObjectURL(res.file),
          sizeText: formatFileSize(res.compressedSize),
        })
      }
      setNewPhotos((prev) => [...prev, ...processed])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengompres foto produk.')
    } finally {
      setCompressingPhoto(false)
    }
  }

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (compressingLogo || compressingDoc || compressingPhoto) {
      toast.error('Tunggu proses kompresi berkas selesai.')
      return
    }

    const terbitDate = parseDateOnly(f.tanggal_terbit_kta)
    const prepared: CoreForm = {
      ...f,
      nama_perusahaan: formatCompanyInput(f.nama_perusahaan, f.badan_usaha),
      website_url: isPlaceholderOrEmpty(f.website_url) ? '' : normalizeUrl(f.website_url),
      katalog_url: isPlaceholderOrEmpty(f.katalog_url) ? '' : normalizeUrl(f.katalog_url),
      nomor_npwp: isPlaceholderOrEmpty(f.nomor_npwp) ? '' : formatNpwp(f.nomor_npwp),
      berlaku_sampai: f.berlaku_sampai || (terbitDate ? toIsoDate(addYears(terbitDate, 4)) : ''),
    }
    setF(prepared)

    const normGdrive = isPlaceholderOrEmpty(linkGdrive) ? '' : normalizeUrl(linkGdrive)
    setLinkGdrive(normGdrive)

    const normPabrikWebsite = isPlaceholderOrEmpty(pabrik.website) ? '' : normalizeUrl(pabrik.website)
    if (normPabrikWebsite !== pabrik.website) {
      setPabrik((p) => ({ ...p, website: normPabrikWebsite }))
    }

    const errs = validate(prepared, normGdrive, normPabrikWebsite, tahunIuran)
    setErrors(errs)
    const errKeys = Object.keys(errs) as (keyof Errors)[]
    if (errKeys.length > 0) {
      const targetTab = FIELD_TAB_MAP[errKeys[0]]
      if (targetTab) setActiveTab(targetTab)
      toast.error('Periksa kembali kolom wajib yang ditandai merah.')
      return
    }
    if (isAdminDpd && !lockedDpd) {
      toast.error('Akun Anda belum terhubung ke DPD manapun.')
      return
    }

    setBusy(true)
    const dpdId = lockedDpd || prepared.dpd_id
    const uploaded: { bucket: string; path: string }[] = []

    try {
      let logoUrl = member?.logo_url ?? null
      let legacyDocPath = member?.dokumen_legalitas_url ?? null
      let docFilePath = member?.dokumen_legalitas?.file_path ?? null
      let docFileName = member?.dokumen_legalitas?.file_name ?? null

      // 1. Upload Logo ke himki-logos
      if (logoInfo) {
        const ext = IMG_TYPES[logoInfo.file.type] ?? 'webp'
        const path = `${dpdId}/${crypto.randomUUID()}.${ext}`
        const { error } = await supabase.storage
          .from('himki-logos')
          .upload(path, logoInfo.file, { contentType: logoInfo.file.type })
        if (error) throw new Error(`Upload logo gagal: ${error.message}`)
        uploaded.push({ bucket: 'himki-logos', path })
        logoUrl = supabase.storage.from('himki-logos').getPublicUrl(path).data.publicUrl
      }

      // 2. Upload Berkas/Scan Legalitas ke himki-dokumen
      if (legalFile) {
        const ext = legalFile.type === 'application/pdf' ? 'pdf' : 'jpg'
        const path = `legalitas/${dpdId}/${crypto.randomUUID()}.${ext}`
        const { error } = await supabase.storage
          .from('himki-dokumen')
          .upload(path, legalFile, { contentType: legalFile.type })
        if (error) throw new Error(`Upload dokumen legalitas gagal: ${error.message}`)
        uploaded.push({ bucket: 'himki-dokumen', path })
        docFilePath = path
        docFileName = legalFile.name
        legacyDocPath = path
      }

      // 3. Upload Foto Produk (maks 4) ke bucket publik 'himki-produk'
      const finalPhotoUrls = [...existingPhotos]
      for (const item of newPhotos) {
        const path = `produk/${dpdId}/${crypto.randomUUID()}.jpg`
        const { error } = await supabase.storage
          .from('himki-produk')
          .upload(path, item.file, { contentType: 'image/jpeg' })
        if (error) throw new Error(`Upload foto produk gagal: ${error.message}`)
        uploaded.push({ bucket: 'himki-produk', path })
        finalPhotoUrls.push(supabase.storage.from('himki-produk').getPublicUrl(path).data.publicUrl)
      }

      const normPabrik: AlamatPabrik = {
        ...pabrik,
        website: normalizeUrl(pabrik.website),
      }
      const dokPayload: DokumenLegalitasJson = {
        checklist: dokChecklist,
        link_gdrive: normGdrive,
        file_path: docFilePath,
        file_name: docFileName,
      }

      const payload: AnggotaInput = {
        nomor_anggota: prepared.nomor_anggota.trim() || '-',
        nama_perusahaan: prepared.nama_perusahaan.trim(),
        badan_usaha: (prepared.badan_usaha || 'Lainnya') as BadanUsaha,
        skala_usaha: (prepared.skala_usaha || 'UMKM') as SkalaUsaha,
        dpd_id: dpdId,
        alamat_lengkap: prepared.alamat_lengkap.trim() || '-',
        kota_kabupaten: prepared.kota_kabupaten.trim() || '-',
        email_utama: prepared.email_utama.trim() || '-',
        telepon_pic: prepared.telepon_pic.trim() || '-',
        nama_pic: prepared.nama_pic.trim() || '-',
        website_url: prepared.website_url || null,
        katalog_url: prepared.katalog_url || null,
        status_keanggotaan: (prepared.status_keanggotaan || 'Pending Verifikasi') as StatusKeanggotaan,
        logo_url: logoUrl,
        dokumen_legalitas_url: legacyDocPath,
        tanggal_terbit_kta: prepared.tanggal_terbit_kta || null,
        berlaku_sampai: prepared.berlaku_sampai || null,
        is_ekspor: isEkspor,
        negara_tujuan_ekspor: isEkspor ? negaraTujuan : [],
        nilai_ekspor_usd: isEkspor ? nilaiEksporUsd : 0,
        // 18-Butir Formulir Resmi HIMKI
        status_badan_usaha: statusBadanUsaha,
        tahun_berdiri: prepared.tahun_berdiri.trim() ? Number(prepared.tahun_berdiri) : null,
        nomor_npwp: prepared.nomor_npwp || null,
        alamat_npwp: prepared.alamat_npwp.trim() || null,
        fax_kantor: prepared.fax_kantor.trim() || null,
        alamat_pabrik: normPabrik,
        alamat_showroom: showroom,
        nama_owner: prepared.nama_owner.trim() || null,
        no_hp_owner: prepared.no_hp_owner.trim() || null,
        omset_tahunan_idr: omsetIdr,
        pasar_dalam_negeri_persen: pasarDalam,
        pasar_luar_negeri_persen: pasarLuar,
        bidang_usaha: bidang,
        produk_detail: produkDetail,
        merek_produk: merekProduk.trim() || null,
        kategori_produk: buildKategoriSummary(produkDetail, merekProduk),
        kebutuhan_bahan_baku: bahanBaku,
        kapasitas_pcs_bulan: kapasitasPcs.trim() ? Number(kapasitasPcs) : 0,
        kapasitas_container_bulan: kapasitasContainer.trim() ? Number(kapasitasContainer) : 0,
        tenaga_kerja_tetap: tkTetap.trim() ? Number(tkTetap) : 0,
        tenaga_kerja_tidak_tetap: tkTidakTetap.trim() ? Number(tkTidakTetap) : 0,
        dokumen_legalitas: dokPayload,
        sertifikat_dimiliki: sertifikat,
        foto_produk_urls: finalPhotoUrls,
        // Keaktifan Organisasi, Iuran & Partisipasi Program HIMKI
        status_iuran: statusIuran,
        tahun_iuran_terakhir: tahunIuran.trim() ? Number(tahunIuran) : null,
        riwayat_partisipasi: riwayatPartisipasi,
      }

      const { error } = member
        ? await supabase.from('anggota').update(payload).eq('id', member.id)
        : await supabase.from('anggota').insert(payload)
      if (error) {
        if (error.code === '23505') throw new Error('Nomor anggota sudah digunakan.')
        if (error.message.toLowerCase().includes('column') || error.code === '42703') {
          throw new Error(
            'Kolom iuran/partisipasi program belum tersedia di database. Jalankan migrasi supabase/migrations/2026_governance_phase1.sql di Supabase SQL Editor.',
          )
        }
        throw new Error(error.message)
      }

      const displayCompany = formatCompanyName(payload.nama_perusahaan, payload.badan_usaha)
      const isVerify =
        Boolean(member) &&
        member?.status_keanggotaan !== 'Aktif' &&
        payload.status_keanggotaan === 'Aktif'

      void logAuditActivity({
        module: 'Keanggotaan',
        action: !member
          ? 'Tambah Anggota Baru'
          : isVerify
            ? 'Verifikasi & Perbarui Anggota'
            : 'Perbarui Data Anggota',
        targetId: member?.id,
        targetLabel: `${displayCompany} (${payload.nomor_anggota})`,
        details: {
          nomor_anggota: payload.nomor_anggota,
          skala_usaha: payload.skala_usaha,
          status_keanggotaan: payload.status_keanggotaan,
          is_ekspor: payload.is_ekspor,
          status_iuran: payload.status_iuran,
        },
      })

      toast.success(member ? 'Data anggota berhasil diperbarui.' : 'Anggota baru berhasil ditambahkan.')
      onSaved()
    } catch (e) {
      for (const u of uploaded) await supabase.storage.from(u.bucket).remove([u.path])
      toast.error(e instanceof Error ? e.message : 'Terjadi kesalahan saat menyimpan.')
      setBusy(false)
    }
  }

  const tabHasError = (t: TabKey) =>
    (Object.keys(errors) as (keyof Errors)[]).some((k) => errors[k] && FIELD_TAB_MAP[k] === t)

  const handleKeyDownAdd = (fn: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      fn()
    }
  }

  return (
    <Modal
      title={member ? 'Edit Data Anggota (Formulir Resmi HIMKI)' : 'Tambah Anggota Baru (Formulir Resmi HIMKI)'}
      onClose={busy ? () => undefined : onClose}
      wide
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#1F3834]"
          >
            Batal
          </button>
          <button
            type="submit"
            form="member-form"
            disabled={busy || compressingLogo || compressingDoc || compressingPhoto}
            className="btn-primary"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {member ? 'Simpan Perubahan' : 'Simpan Anggota Baru'}
          </button>
        </>
      }
    >
      {/* 5-Tab Navigation Bar (HIMKI Deep Teal #0D6E62) */}
      <div className="mb-5 flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-3 dark:border-[#1F3834]">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.key
          const hasErr = tabHasError(t.key)
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300 dark:hover:bg-[#1F3834]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{t.short}</span>
              {t.key === 'organisasi' && riwayatPartisipasi.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-white/20 text-current' : 'bg-[#D4A338]/20 text-[#7E5918] dark:text-[#EED48E]'
                  }`}
                >
                  {riwayatPartisipasi.length}
                </span>
              )}
              {hasErr && <span className="h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />}
            </button>
          )
        })}
      </div>

      <form id="member-form" onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-4">
        {/* ==================== TAB 1: PROFIL & LEGALITAS DASAR (Butir 1–6) ==================== */}
        {activeTab === 'profil' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nomor Anggota" error={errors.nomor_anggota}>
              <input className="input-base" placeholder="H 0001/SMR/HIMKI/XI/2026" {...bind('nomor_anggota')} />
            </Field>
            <Field label="Wilayah DPD *" error={errors.dpd_id}>
              <select className="input-base" {...bind('dpd_id')} disabled={isAdminDpd}>
                <option value="">Pilih DPD…</option>
                {dpds.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="1. Nama Perusahaan *" error={errors.nama_perusahaan}>
              <input
                className="input-base"
                placeholder="PT. KOLONI TIMUR"
                {...bind('nama_perusahaan')}
                onBlur={() => set('nama_perusahaan', formatCompanyInput(f.nama_perusahaan, f.badan_usaha))}
              />
            </Field>
            <Field label="Badan Usaha" error={errors.badan_usaha}>
              <select
                className="input-base"
                value={f.badan_usaha}
                onChange={(e) =>
                  setF((p) => ({
                    ...p,
                    badan_usaha: e.target.value as BadanUsaha | '',
                    nama_perusahaan: formatCompanyInput(p.nama_perusahaan, e.target.value),
                  }))
                }
              >
                <option value="">Pilih…</option>
                {BADAN_USAHA.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="2. Status Badan Usaha (boleh pilih lebih dari satu)" full>
              <div className="flex flex-wrap gap-2">
                {STATUS_BADAN_USAHA_OPTIONS.map((opt) => {
                  const checked = statusBadanUsaha.includes(opt)
                  return (
                    <label
                      key={opt}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        checked
                          ? 'border-[#0D6E62] bg-teal-50 text-[#08473F] dark:border-[#2DD4BF] dark:bg-teal-500/15 dark:text-[#2DD4BF]'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setStatusBadanUsaha((prev) => toggleInList(prev, opt))}
                        className="accent-[#0D6E62]"
                      />
                      {opt}
                    </label>
                  )
                })}
              </div>
            </Field>

            <Field label="3. Tahun Berdiri (4 digit)" error={errors.tahun_berdiri}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="contoh: 2012"
                className="input-base"
                value={f.tahun_berdiri}
                onChange={(e) => set('tahun_berdiri', e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
            </Field>
            <Field label="5. Nomor NPWP (XX.XXX.XXX.X-XXX.XXX)">
              <input
                type="text"
                placeholder="01.234.567.8-901.000"
                className="input-base font-mono"
                value={f.nomor_npwp}
                onChange={(e) => set('nomor_npwp', formatNpwp(e.target.value))}
              />
            </Field>

            <Field label="6. Alamat NPWP" full>
              <textarea rows={2} className="input-base" placeholder="Alamat sesuai kartu NPWP perusahaan" {...bind('alamat_npwp')} />
            </Field>

            <Field label="Skala Usaha" error={errors.skala_usaha}>
              <select className="input-base" {...bind('skala_usaha')}>
                <option value="">Pilih…</option>
                {SKALA_USAHA.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="Status Keanggotaan" error={errors.status_keanggotaan}>
              <select className="input-base" {...bind('status_keanggotaan')}>
                <option value="">Pilih…</option>
                {STATUS_KEANGGOTAAN.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>

            <Field label="Tanggal Terbit KTA (opsional)" error={errors.tanggal_terbit_kta}>
              <input
                type="date"
                className="input-base"
                value={f.tanggal_terbit_kta}
                onChange={(e) => {
                  const v = e.target.value
                  setF((p) => {
                    const d = parseDateOnly(v)
                    return {
                      ...p,
                      tanggal_terbit_kta: v,
                      berlaku_sampai: !berlakuTouched && d ? toIsoDate(addYears(d, 4)) : p.berlaku_sampai,
                    }
                  })
                }}
              />
            </Field>
            <Field label="Berlaku Sampai (default +4 tahun)" error={errors.berlaku_sampai}>
              <input
                type="date"
                className="input-base"
                value={f.berlaku_sampai}
                onChange={(e) => {
                  setBerlakuTouched(true)
                  set('berlaku_sampai', e.target.value)
                }}
              />
            </Field>

            <Field label="Logo Perusahaan (PNG/JPG/WebP, kompres otomatis maks 400×400px)" error={errors.logo} full>
              <div className="flex items-center gap-3">
                {member?.logo_url && !logoInfo && <CompanyLogo url={member.logo_url} name={member.nama_perusahaan} />}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleLogoChange(e)}
                  className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#0D6E62] file:px-3 file:py-2 file:text-white dark:file:bg-[#D4A338] dark:file:text-[#08473F]"
                />
              </div>
              {compressingLogo && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" /> Mengompres logo…
                </p>
              )}
              {logoInfo && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Dikompres: {formatFileSize(logoInfo.originalSize)} → <strong>{formatFileSize(logoInfo.compressedSize)}</strong>
                </p>
              )}
            </Field>
          </div>
        )}

        {/* ==================== TAB 2: ALAMAT KANTOR, PABRIK & SHOWROOM (Butir 4) ==================== */}
        {activeTab === 'alamat' && (
          <div className="space-y-4">
            <SectionCard title="4A. Office (Kantor Utama)">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Alamat Kantor" error={errors.alamat_lengkap} full>
                  <textarea rows={2} className="input-base" {...bind('alamat_lengkap')} />
                </Field>
                <Field label="Kota / Kabupaten" error={errors.kota_kabupaten}>
                  <input className="input-base" placeholder="contoh: Kabupaten Jepara" {...bind('kota_kabupaten')} />
                </Field>
                <Field label="Email Kantor" error={errors.email_utama}>
                  <input type="email" className="input-base" placeholder="info@perusahaan.co.id" {...bind('email_utama')} />
                </Field>
                <Field label="Website Perusahaan" error={errors.website_url}>
                  <input
                    className="input-base"
                    placeholder="https://www.perusahaan.com"
                    {...bind('website_url')}
                    onBlur={() => set('website_url', isPlaceholderOrEmpty(f.website_url) ? f.website_url : normalizeUrl(f.website_url))}
                  />
                </Field>
                <Field label="Link Katalog Produk / E-Catalogue" error={errors.katalog_url}>
                  <input
                    className="input-base"
                    placeholder="Tautan PDF Katalog / Google Drive / halaman katalog"
                    {...bind('katalog_url')}
                    onBlur={() => set('katalog_url', isPlaceholderOrEmpty(f.katalog_url) ? f.katalog_url : normalizeUrl(f.katalog_url))}
                  />
                </Field>
                <Field label="Telp / HP Kantor / PIC" error={errors.telepon_pic}>
                  <input type="tel" className="input-base" placeholder="0812-3456-7890" {...bind('telepon_pic')} />
                </Field>
                <Field label="Fax Kantor">
                  <input className="input-base" placeholder="(0291) 591xxx" {...bind('fax_kantor')} />
                </Field>
              </div>
            </SectionCard>

            <SectionCard
              title="4B. Factory (Pabrik)"
              action={
                <button
                  type="button"
                  onClick={() =>
                    setPabrik({
                      alamat: f.alamat_lengkap,
                      email: f.email_utama,
                      website: f.website_url,
                      telp: f.telepon_pic,
                      fax: f.fax_kantor,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D6E62]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D6E62] hover:bg-teal-50 dark:border-[#2DD4BF]/30 dark:bg-[#132421] dark:text-[#2DD4BF]"
                >
                  <Copy className="h-3 w-3" /> Samakan dengan Alamat Kantor
                </button>
              }
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Alamat Pabrik" full>
                  <textarea
                    rows={2}
                    className="input-base"
                    value={pabrik.alamat}
                    onChange={(e) => setPabrik((p) => ({ ...p, alamat: e.target.value }))}
                  />
                </Field>
                <Field label="Email Pabrik">
                  <input
                    type="email"
                    className="input-base"
                    value={pabrik.email}
                    onChange={(e) => setPabrik((p) => ({ ...p, email: e.target.value }))}
                  />
                </Field>
                <Field label="Website Pabrik" error={errors.pabrik_website}>
                  <input
                    className="input-base"
                    value={pabrik.website}
                    onChange={(e) => setPabrik((p) => ({ ...p, website: e.target.value }))}
                    onBlur={() =>
                      setPabrik((p) => ({
                        ...p,
                        website: isPlaceholderOrEmpty(p.website) ? p.website : normalizeUrl(p.website),
                      }))
                    }
                  />
                </Field>
                <Field label="Telp Pabrik">
                  <input
                    className="input-base"
                    value={pabrik.telp}
                    onChange={(e) => setPabrik((p) => ({ ...p, telp: e.target.value }))}
                  />
                </Field>
                <Field label="Fax Pabrik">
                  <input
                    className="input-base"
                    value={pabrik.fax}
                    onChange={(e) => setPabrik((p) => ({ ...p, fax: e.target.value }))}
                  />
                </Field>
              </div>
            </SectionCard>

            <SectionCard
              title="4C. Showroom"
              action={
                <button
                  type="button"
                  onClick={() =>
                    setShowroom({
                      alamat: pabrik.alamat || f.alamat_lengkap,
                      telp: pabrik.telp || f.telepon_pic,
                      fax: pabrik.fax || f.fax_kantor,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D6E62]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D6E62] hover:bg-teal-50 dark:border-[#2DD4BF]/30 dark:bg-[#132421] dark:text-[#2DD4BF]"
                >
                  <Copy className="h-3 w-3" /> Samakan dengan Alamat Pabrik
                </button>
              }
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Alamat Showroom" full>
                  <textarea
                    rows={2}
                    className="input-base"
                    value={showroom.alamat}
                    onChange={(e) => setShowroom((s) => ({ ...s, alamat: e.target.value }))}
                  />
                </Field>
                <Field label="Telp Showroom">
                  <input
                    className="input-base"
                    value={showroom.telp}
                    onChange={(e) => setShowroom((s) => ({ ...s, telp: e.target.value }))}
                  />
                </Field>
                <Field label="Fax Showroom">
                  <input
                    className="input-base"
                    value={showroom.fax}
                    onChange={(e) => setShowroom((s) => ({ ...s, fax: e.target.value }))}
                  />
                </Field>
              </div>
            </SectionCard>
          </div>
        )}

        {/* ==================== TAB 3: PIMPINAN, OMSET & ORIENTASI PASAR (Butir 7–9 & 15) ==================== */}
        {activeTab === 'pimpinan' && (
          <div className="space-y-4">
            <SectionCard title="7. Pemilik / Owner & 8. Penanggung Jawab / PIC">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="7. Nama Pemilik / Owner">
                  <input className="input-base" placeholder="Nama lengkap pemilik" {...bind('nama_owner')} />
                </Field>
                <Field label="No. HP Owner">
                  <input type="tel" className="input-base" placeholder="0812-xxxx-xxxx" {...bind('no_hp_owner')} />
                </Field>
                <div className="flex justify-end sm:col-span-2">
                  <button
                    type="button"
                    onClick={() =>
                      setF((p) => ({
                        ...p,
                        nama_pic: p.nama_owner || p.nama_pic,
                        telepon_pic: p.no_hp_owner || p.telepon_pic,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D6E62]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D6E62] hover:bg-teal-50 dark:border-[#2DD4BF]/30 dark:bg-[#132421] dark:text-[#2DD4BF]"
                  >
                    <Copy className="h-3 w-3" /> Samakan dengan Pemilik/Owner
                  </button>
                </div>
                <Field label="8. Penanggung Jawab / PIC" error={errors.nama_pic}>
                  <input className="input-base" placeholder="Nama pimpinan / PIC" {...bind('nama_pic')} />
                </Field>
                <Field label="No. HP PIC" error={errors.telepon_pic}>
                  <input type="tel" className="input-base" placeholder="0812-3456-7890" {...bind('telepon_pic')} />
                </Field>
              </div>
            </SectionCard>

            <SectionCard title="9. Total Omset Perusahaan (Rupiah / Tahun)">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={omsetIdr > 0 ? omsetIdr.toLocaleString('id-ID') : ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '')
                    setOmsetIdr(digits ? Number(digits) : 0)
                  }}
                  placeholder="1.500.000.000"
                  className="input-base pl-10 font-semibold"
                />
              </div>
            </SectionCard>

            <SectionCard title="15. Orientasi Pasar (Dalam Negeri vs Luar Negeri)">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Pasar Dalam Negeri (%)">
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={pasarDalam}
                      onChange={(e) => handlePasarDalamChange(e.target.value)}
                      className="input-base pr-10 font-semibold"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      %
                    </span>
                  </div>
                </Field>
                <Field label="Pasar Luar Negeri / Ekspor (%)">
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={pasarLuar}
                      onChange={(e) => handlePasarLuarChange(e.target.value)}
                      className="input-base pr-10 font-semibold"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      %
                    </span>
                  </div>
                </Field>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <Globe className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                <span>
                  Status otomatis:{' '}
                  <strong className={isEkspor ? 'text-[#0D6E62] dark:text-[#2DD4BF]' : ''}>
                    {isEkspor ? `Eksportir (${pasarLuar}% Luar Negeri)` : 'Pasar Lokal (100% Dalam Negeri)'}
                  </strong>
                </span>
              </div>

              {isEkspor && (
                <div className="space-y-4 border-t border-slate-200 pt-3 dark:border-[#1F3834]">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Negara Tujuan Ekspor
                    </label>
                    {negaraTujuan.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {negaraTujuan.map((c) => (
                          <span
                            key={c}
                            className="inline-flex items-center gap-1 rounded-full bg-[#0D6E62] px-2.5 py-1 text-xs font-medium text-white dark:bg-[#D4A338] dark:text-[#08473F]"
                          >
                            {c}
                            <button
                              type="button"
                              onClick={() => setNegaraTujuan((prev) => prev.filter((x) => x !== c))}
                              aria-label={`Hapus ${c}`}
                              className="rounded-full p-0.5 hover:bg-black/15"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {NEGARA_EKSPOR_POPULER.map((c) => {
                        const active = negaraTujuan.includes(c)
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNegaraTujuan((prev) => toggleInList(prev, c))}
                            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                              active
                                ? 'border-[#0D6E62] bg-teal-50 text-[#0D6E62] dark:border-[#2DD4BF] dark:bg-teal-500/20 dark:text-[#2DD4BF]'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-300'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {c}
                          </button>
                        )
                      })}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customNegara}
                        onChange={(e) => setCustomNegara(e.target.value)}
                        onKeyDown={handleKeyDownAdd(addCustomNegara)}
                        placeholder="Tambah negara lain lalu tekan Enter…"
                        className="input-base py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={addCustomNegara}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-[#1F3834] dark:bg-[#132421]"
                      >
                        <Plus className="h-3.5 w-3.5" /> Tambah
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Rata-rata Nilai Ekspor per Tahun (USD)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                        USD $
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={nilaiEksporUsd > 0 ? nilaiEksporUsd.toLocaleString('id-ID') : ''}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '')
                          setNilaiEksporUsd(digits ? Number(digits) : 0)
                        }}
                        placeholder="150.000"
                        className="input-base pl-16 font-semibold"
                      />
                    </div>
                  </div>
                </div>
              )}
            </SectionCard>
          </div>
        )}

        {/* ==================== TAB 4: BIDANG USAHA, PRODUK & KAPASITAS (Butir 10–14) ==================== */}
        {activeTab === 'bidang' && (
          <div className="space-y-4">
            <SectionCard title="10. Bidang Usaha / Industri">
              <div className="space-y-3 text-xs">
                {/* A. Industri Furniture */}
                <div>
                  <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">A. Industri Furniture</div>
                  <div className="flex flex-wrap gap-2">
                    {BIDANG_FURNITURE_OPTIONS.map((opt) => (
                      <label key={opt} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-[#1F3834] dark:bg-[#132421]">
                        <input
                          type="checkbox"
                          checked={bidang.furniture.includes(opt)}
                          onChange={() => setBidang((b) => ({ ...b, furniture: toggleInList(b.furniture, opt) }))}
                          className="accent-[#0D6E62]"
                        />
                        {opt}
                      </label>
                    ))}
                    <input
                      type="text"
                      value={bidang.furniture_lainnya}
                      onChange={(e) => setBidang((b) => ({ ...b, furniture_lainnya: e.target.value }))}
                      placeholder="Lainnya (sebutkan)…"
                      className="input-base w-44 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* B. Industri Kerajinan */}
                <div>
                  <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">B. Industri Kerajinan</div>
                  <div className="flex flex-wrap gap-2">
                    {BIDANG_KERAJINAN_OPTIONS.map((opt) => (
                      <label key={opt} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-[#1F3834] dark:bg-[#132421]">
                        <input
                          type="checkbox"
                          checked={bidang.kerajinan.includes(opt)}
                          onChange={() => setBidang((b) => ({ ...b, kerajinan: toggleInList(b.kerajinan, opt) }))}
                          className="accent-[#0D6E62]"
                        />
                        {opt}
                      </label>
                    ))}
                    <input
                      type="text"
                      value={bidang.kerajinan_lainnya}
                      onChange={(e) => setBidang((b) => ({ ...b, kerajinan_lainnya: e.target.value }))}
                      placeholder="Lainnya (sebutkan)…"
                      className="input-base w-44 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* C. Industri Pendukung */}
                <div>
                  <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">C. Industri Pendukung</div>
                  <div className="flex flex-wrap gap-2">
                    {BIDANG_PENDUKUNG_OPTIONS.map((opt) => (
                      <label key={opt} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-[#1F3834] dark:bg-[#132421]">
                        <input
                          type="checkbox"
                          checked={bidang.pendukung.includes(opt)}
                          onChange={() => setBidang((b) => ({ ...b, pendukung: toggleInList(b.pendukung, opt) }))}
                          className="accent-[#0D6E62]"
                        />
                        {opt}
                      </label>
                    ))}
                    <input
                      type="text"
                      value={bidang.pendukung_lainnya}
                      onChange={(e) => setBidang((b) => ({ ...b, pendukung_lainnya: e.target.value }))}
                      placeholder="Lainnya (sebutkan)…"
                      className="input-base w-44 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="11. Produk yang Dihasilkan & Merek">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Mebel (contoh: Kursi, Sofa dan Meja)">
                  <input
                    className="input-base"
                    placeholder="Kursi, Sofa, Meja Makan"
                    value={produkDetail.mebel}
                    onChange={(e) => setProdukDetail((p) => ({ ...p, mebel: e.target.value }))}
                  />
                </Field>
                <Field label="Kerajinan">
                  <input
                    className="input-base"
                    placeholder="Anyaman Rotan, Dekorasi Rumah"
                    value={produkDetail.kerajinan}
                    onChange={(e) => setProdukDetail((p) => ({ ...p, kerajinan: e.target.value }))}
                  />
                </Field>
                <Field label="Produk Lainnya (sebutkan)">
                  <input
                    className="input-base"
                    value={produkDetail.lainnya}
                    onChange={(e) => setProdukDetail((p) => ({ ...p, lainnya: e.target.value }))}
                  />
                </Field>
                <Field label="Merek Produk">
                  <input
                    className="input-base"
                    placeholder="Nama merek dagang"
                    value={merekProduk}
                    onChange={(e) => setMerekProduk(e.target.value)}
                  />
                </Field>
              </div>
            </SectionCard>

            <SectionCard title="12. Kebutuhan Bahan Baku">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Kayu (M³)">
                  <input
                    className="input-base"
                    placeholder="contoh: 50 M³"
                    value={bahanBaku.kayu_m3}
                    onChange={(e) => setBahanBaku((b) => ({ ...b, kayu_m3: e.target.value }))}
                  />
                </Field>
                <Field label="Rotan (Ton)">
                  <input
                    className="input-base"
                    placeholder="contoh: 5 Ton"
                    value={bahanBaku.rotan_ton}
                    onChange={(e) => setBahanBaku((b) => ({ ...b, rotan_ton: e.target.value }))}
                  />
                </Field>
                <Field label="Bambu (Batang/Ton)">
                  <input
                    className="input-base"
                    value={bahanBaku.bambu}
                    onChange={(e) => setBahanBaku((b) => ({ ...b, bambu: e.target.value }))}
                  />
                </Field>
                <Field label="Metal / Besi (Batang/Ton)">
                  <input
                    className="input-base"
                    value={bahanBaku.metal_besi}
                    onChange={(e) => setBahanBaku((b) => ({ ...b, metal_besi: e.target.value }))}
                  />
                </Field>
                <Field label="Panel Board (M³/Ton)">
                  <input
                    className="input-base"
                    value={bahanBaku.panel_board}
                    onChange={(e) => setBahanBaku((b) => ({ ...b, panel_board: e.target.value }))}
                  />
                </Field>
                <Field label="Lainnya (Nama & Jumlah)">
                  <div className="flex gap-1.5">
                    <input
                      className="input-base"
                      placeholder="Nama bahan"
                      value={bahanBaku.lainnya_nama}
                      onChange={(e) => setBahanBaku((b) => ({ ...b, lainnya_nama: e.target.value }))}
                    />
                    <input
                      className="input-base w-24"
                      placeholder="Jumlah"
                      value={bahanBaku.lainnya_jumlah}
                      onChange={(e) => setBahanBaku((b) => ({ ...b, lainnya_jumlah: e.target.value }))}
                    />
                  </div>
                </Field>
              </div>
            </SectionCard>

            <div className="grid gap-4 sm:grid-cols-2">
              <SectionCard title="13. Kapasitas Produksi">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="pcs / bulan">
                    <input
                      type="number"
                      min={0}
                      className="input-base"
                      value={kapasitasPcs}
                      onChange={(e) => setKapasitasPcs(e.target.value)}
                    />
                  </Field>
                  <Field label="Container / bulan">
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      className="input-base"
                      value={kapasitasContainer}
                      onChange={(e) => setKapasitasContainer(e.target.value)}
                    />
                  </Field>
                </div>
              </SectionCard>

              <SectionCard title="14. Jumlah Tenaga Kerja">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Tenaga Kerja Tetap (orang)">
                    <input
                      type="number"
                      min={0}
                      className="input-base"
                      value={tkTetap}
                      onChange={(e) => setTkTetap(e.target.value)}
                    />
                  </Field>
                  <Field label="Tidak Tetap (orang)">
                    <input
                      type="number"
                      min={0}
                      className="input-base"
                      value={tkTidakTetap}
                      onChange={(e) => setTkTidakTetap(e.target.value)}
                    />
                  </Field>
                </div>
              </SectionCard>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: DOKUMEN LEGALITAS, SERTIFIKAT & FOTO PRODUK (Butir 16–18) ==================== */}
        {activeTab === 'dokumen' && (
          <div className="space-y-4">
            <SectionCard title="16. Kelengkapan Dokumen Legalitas Perusahaan">
              <div className="grid gap-2 sm:grid-cols-2">
                {DOKUMEN_LEGALITAS_OPTIONS.map((item) => (
                  <label
                    key={item}
                    className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-[#1F3834] dark:bg-[#132421]"
                  >
                    <input
                      type="checkbox"
                      checked={dokChecklist.includes(item)}
                      onChange={() => setDokChecklist((prev) => toggleInList(prev, item))}
                      className="mt-0.5 accent-[#0D6E62]"
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>

              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <Field label="Tautan Folder Google Drive Berkas (opsional)" error={errors.link_gdrive}>
                  <input
                    className="input-base"
                    placeholder="drive.google.com/drive/folders/..."
                    value={linkGdrive}
                    onChange={(e) => setLinkGdrive(e.target.value)}
                    onBlur={() => setLinkGdrive(isPlaceholderOrEmpty(linkGdrive) ? linkGdrive : normalizeUrl(linkGdrive))}
                  />
                </Field>
                <Field label="Upload Berkas / Scan Legalitas (PDF maks 500 KB / Gambar)" error={errors.doc}>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleLegalDocChange(e)}
                    className="block w-full text-xs file:mr-2.5 file:rounded-lg file:border-0 file:bg-[#0D6E62] file:px-3 file:py-2 file:text-white dark:file:bg-[#D4A338] dark:file:text-[#08473F]"
                  />
                  {compressingDoc && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <Loader2 className="h-3 w-3 animate-spin" /> Mengompres gambar scan…
                    </p>
                  )}
                  {legalFile ? (
                    <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {legalFile.name} ({formatFileSize(legalFile.size)})
                    </p>
                  ) : (member?.dokumen_legalitas?.file_path || member?.dokumen_legalitas_url) && !errors.doc ? (
                    <p className="mt-1 text-xs text-slate-500">Berkas legalitas sudah tersimpan; unggah file baru untuk mengganti.</p>
                  ) : !errors.doc ? (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                      <AlertTriangle className="h-3 w-3" /> PDF maks 500 KB; file gambar dikompres otomatis.
                    </p>
                  ) : null}
                </Field>
              </div>
            </SectionCard>

            <SectionCard title="17. Sertifikat yang Dimiliki Perusahaan">
              <div className="flex flex-wrap gap-2">
                {SERTIFIKAT_OPTIONS.map((cert) => {
                  const checked = sertifikat.includes(cert)
                  return (
                    <label
                      key={cert}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        checked
                          ? 'border-[#0D6E62] bg-teal-50 text-[#08473F] dark:border-[#2DD4BF] dark:bg-teal-500/15 dark:text-[#2DD4BF]'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setSertifikat((prev) => toggleInList(prev, cert))}
                        className="accent-[#0D6E62]"
                      />
                      {cert}
                    </label>
                  )
                })}
              </div>

              {/* Sertifikat kustom yang sudah ditambahkan */}
              {sertifikat.filter((s) => !(SERTIFIKAT_OPTIONS as readonly string[]).includes(s)).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {sertifikat
                    .filter((s) => !(SERTIFIKAT_OPTIONS as readonly string[]).includes(s))
                    .map((custom) => (
                      <span
                        key={custom}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0D6E62] px-2.5 py-1 text-xs font-medium text-white dark:bg-[#D4A338] dark:text-[#08473F]"
                      >
                        {custom}
                        <button
                          type="button"
                          onClick={() => setSertifikat((prev) => prev.filter((x) => x !== custom))}
                          className="rounded-full p-0.5 hover:bg-black/15"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customSertifikat}
                  onChange={(e) => setCustomSertifikat(e.target.value)}
                  onKeyDown={handleKeyDownAdd(addCustomSertifikat)}
                  placeholder="Tambah sertifikat lainnya lalu tekan Enter…"
                  className="input-base py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={addCustomSertifikat}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-[#1F3834] dark:bg-[#132421]"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah
                </button>
              </div>
            </SectionCard>

            <SectionCard title={`18. Foto Produk Perusahaan (Maks ${MAX_PRODUCT_PHOTOS} Foto, Kompres Otomatis 1000px)`}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {existingPhotos.map((url, idx) => (
                  <div key={`ex-${idx}`} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1F3834]">
                    <img src={url} alt={`Produk ${idx + 1}`} className="h-28 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setExistingPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Hapus foto produk"
                      className="absolute right-1.5 top-1.5 rounded-full bg-red-600/90 p-1 text-white shadow hover:bg-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {newPhotos.map((p, idx) => (
                  <div key={`new-${idx}`} className="group relative overflow-hidden rounded-xl border border-[#0D6E62]/40 bg-white">
                    <img src={p.previewUrl} alt={`Baru ${idx + 1}`} className="h-28 w-full object-cover" />
                    <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-white">
                      {p.sizeText}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(p.previewUrl)
                        setNewPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }}
                      aria-label="Hapus foto baru"
                      className="absolute right-1.5 top-1.5 rounded-full bg-red-600/90 p-1 text-white shadow hover:bg-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {existingPhotos.length + newPhotos.length < MAX_PRODUCT_PHOTOS && (
                  <label className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-center text-xs text-slate-500 transition hover:border-[#0D6E62] hover:text-[#0D6E62] dark:border-[#1F3834] dark:text-slate-400">
                    {compressingPhoto ? (
                      <Loader2 className="h-5 w-5 animate-spin text-gold" />
                    ) : (
                      <>
                        <ImagePlus className="h-5 w-5" />
                        <span className="mt-1 font-medium">Tambah Foto</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      onChange={(e) => void handleProductPhotosChange(e)}
                      disabled={compressingPhoto}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </SectionCard>
          </div>
        )}

        {/* ==================== TAB 6: KEAKTIFAN ORGANISASI, IURAN & PARTISIPASI PROGRAM HIMKI ==================== */}
        {activeTab === 'organisasi' && (
          <div className="space-y-4">
            <SectionCard
              title="Status Iuran Tahunan Anggota"
              action={
                <IuranBadge
                  status={statusIuran}
                  tahun={tahunIuran.trim() ? Number(tahunIuran) : null}
                />
              }
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Status Iuran Tahunan">
                  <select
                    className="input-base"
                    value={statusIuran}
                    onChange={(e) => setStatusIuran(e.target.value as StatusIuran)}
                  >
                    {STATUS_IURAN.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Tahun Iuran Terakhir (4 digit)" error={errors.tahun_iuran_terakhir}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder={`contoh: ${new Date().getFullYear()}`}
                    className="input-base"
                    value={tahunIuran}
                    onChange={(e) => setTahunIuran(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </Field>
              </div>
            </SectionCard>

            <SectionCard title="Log Partisipasi & Benefit Program Nasional HIMKI">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Pilih Cepat Kategori Program
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PROGRAM_PARTISIPASI_OPTIONS.map((opt) => {
                    const selected = progKategori === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setProgKategori(opt)}
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                          selected
                            ? 'border-[#0D6E62] bg-[#0D6E62] text-white dark:border-[#D4A338] dark:bg-[#D4A338] dark:text-[#08473F]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-300'
                        }`}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Tahun *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    className="input-base py-2 text-xs"
                    placeholder="2026"
                    value={progTahun}
                    onChange={(e) => setProgTahun(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Keterangan / Peran (opsional)
                  </label>
                  <input
                    type="text"
                    className="input-base py-2 text-xs"
                    placeholder="misal: Exhibitor Hall 9, Peserta Kurasi, Delegasi Misi Dagang"
                    value={progKeterangan}
                    onChange={(e) => setProgKeterangan(e.target.value)}
                    onKeyDown={handleKeyDownAdd(addPartisipasiProgram)}
                  />
                </div>
                <div className="flex items-end sm:col-span-3">
                  <button
                    type="button"
                    onClick={addPartisipasiProgram}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0D6E62] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#095249] dark:bg-[#D4A338] dark:text-[#08473F] dark:hover:bg-[#E3BC5A]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Log
                  </button>
                </div>
              </div>

              {riwayatPartisipasi.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-6 text-center text-xs text-slate-500 dark:border-[#1F3834] dark:bg-[#132421]/60 dark:text-slate-400">
                  Belum ada log partisipasi program. Pilih kategori di atas lalu klik <strong>Tambah Log</strong>.
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  {riwayatPartisipasi.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs dark:border-[#1F3834] dark:bg-[#132421]"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#0D6E62]/10 px-2.5 py-0.5 font-semibold text-[#08473F] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
                          {item.kategori}
                        </span>
                        <span className="rounded bg-[#D4A338]/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#7E5918] dark:text-[#EED48E]">
                          {item.tahun}
                        </span>
                        {item.keterangan && (
                          <span className="text-slate-600 dark:text-slate-300">{item.keterangan}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setRiwayatPartisipasi((prev) => prev.filter((x) => x.id !== item.id))}
                        aria-label={`Hapus log ${item.kategori} ${item.tahun}`}
                        className="shrink-0 rounded p-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        )}
      </form>
    </Modal>
  )
}
