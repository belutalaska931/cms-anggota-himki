import { useState } from 'react'
import type { ChangeEvent, FormEvent, KeyboardEvent, ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Globe, Loader2, Plus, X } from 'lucide-react'
import Modal from '../Modal'
import { CompanyLogo } from './MemberParts'
import { supabase } from '../../lib/supabase'
import { compressLogoImage, formatFileSize } from '../../lib/imageCompress'
import { formatCompanyInput, isValidWebUrl, normalizeUrl } from '../../lib/smartFormat'
import { addYears, parseDateOnly, toIsoDate } from '../../lib/kta'
import type { CompressedLogoResult } from '../../lib/imageCompress'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { BADAN_USAHA, NEGARA_EKSPOR_POPULER, SKALA_USAHA, STATUS_KEANGGOTAAN } from '../../types/anggota'
import type { Anggota, AnggotaInput, BadanUsaha, SkalaUsaha, StatusKeanggotaan } from '../../types/anggota'
import type { Dpd } from '../../types'

const MAX_LOGO_SOURCE = 10 * 1024 * 1024 // Batas file mentah sebelum kompresi otomatis ke < 80KB
const MAX_DOC = 500 * 1024 // Maksimal 500 KB untuk dokumen legalitas PDF
const LOGO_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

interface FormState {
  nomor_anggota: string
  nama_perusahaan: string
  badan_usaha: BadanUsaha | ''
  skala_usaha: SkalaUsaha | ''
  dpd_id: string
  alamat_lengkap: string
  kota_kabupaten: string
  email_utama: string
  telepon_pic: string
  nama_pic: string
  website_url: string
  katalog_url: string
  status_keanggotaan: StatusKeanggotaan | ''
  tanggal_terbit_kta: string
  berlaku_sampai: string
}
type Errors = Partial<Record<keyof FormState | 'logo' | 'doc', string>>

const URL_ERROR = 'Alamat tidak valid (contoh: namaperusahaan.com)'

function validate(f: FormState, logo: File | null, doc: File | null): Errors {
  const e: Errors = {}
  const req = (k: keyof FormState, msg: string) => {
    if (!f[k].trim()) e[k] = msg
  }
  req('nomor_anggota', 'Nomor anggota wajib diisi')
  req('nama_perusahaan', 'Nama perusahaan wajib diisi')
  req('badan_usaha', 'Pilih badan usaha')
  req('skala_usaha', 'Pilih skala usaha')
  req('dpd_id', 'Pilih DPD')
  req('alamat_lengkap', 'Alamat wajib diisi')
  req('kota_kabupaten', 'Kota/kabupaten wajib diisi')
  req('nama_pic', 'Nama PIC wajib diisi')
  req('status_keanggotaan', 'Pilih status keanggotaan')
  if (!e.email_utama) {
    if (!f.email_utama.trim()) e.email_utama = 'Email wajib diisi'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email_utama.trim())) e.email_utama = 'Format email tidak valid'
  }
  const digits = f.telepon_pic.replace(/\D/g, '')
  if (!f.telepon_pic.trim()) e.telepon_pic = 'Telepon wajib diisi'
  else if (!/^[0-9+\-\s()]+$/.test(f.telepon_pic) || digits.length < 8 || digits.length > 15)
    e.telepon_pic = 'Nomor telepon tidak valid (8-15 digit)'
  if (f.website_url.trim() && !isValidWebUrl(normalizeUrl(f.website_url))) e.website_url = URL_ERROR
  if (f.katalog_url.trim() && !isValidWebUrl(normalizeUrl(f.katalog_url))) e.katalog_url = URL_ERROR
  if (f.tanggal_terbit_kta && !parseDateOnly(f.tanggal_terbit_kta)) e.tanggal_terbit_kta = 'Tanggal tidak valid'
  if (f.berlaku_sampai && !parseDateOnly(f.berlaku_sampai)) e.berlaku_sampai = 'Tanggal tidak valid'
  else if (f.tanggal_terbit_kta && f.berlaku_sampai && f.berlaku_sampai < f.tanggal_terbit_kta)
    e.berlaku_sampai = 'Tanggal berlaku harus setelah tanggal terbit'
  if (logo) {
    if (!LOGO_TYPES[logo.type]) e.logo = 'Logo harus PNG, JPG, atau WebP'
    else if (logo.size > MAX_LOGO_SOURCE) e.logo = 'Ukuran file gambar mentah maksimal 10MB'
  }
  if (doc) {
    if (doc.type !== 'application/pdf') e.doc = 'Dokumen harus berformat PDF'
    else if (doc.size > MAX_DOC) {
      e.doc = `Ukuran file PDF (${formatFileSize(doc.size)}) melebihi batas maksimal 500 KB. Silakan kompres PDF terlebih dahulu.`
    }
  }
  return e
}

function Field({ label, error, children, full }: { label: string; error?: string; children: ReactNode; full?: boolean }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <label className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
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

  const [f, setF] = useState<FormState>({
    nomor_anggota: member?.nomor_anggota ?? '',
    nama_perusahaan: member?.nama_perusahaan ?? '',
    badan_usaha: member?.badan_usaha ?? '',
    skala_usaha: member?.skala_usaha ?? '',
    dpd_id: lockedDpd || member?.dpd_id || '',
    alamat_lengkap: member?.alamat_lengkap ?? '',
    kota_kabupaten: member?.kota_kabupaten ?? '',
    email_utama: member?.email_utama ?? '',
    telepon_pic: member?.telepon_pic ?? '',
    nama_pic: member?.nama_pic ?? '',
    website_url: member?.website_url ?? '',
    katalog_url: member?.katalog_url ?? '',
    status_keanggotaan: member?.status_keanggotaan ?? 'Pending Verifikasi',
    tanggal_terbit_kta: member?.tanggal_terbit_kta?.slice(0, 10) ?? '',
    berlaku_sampai: member?.berlaku_sampai?.slice(0, 10) ?? '',
  })
  const [berlakuTouched, setBerlakuTouched] = useState(Boolean(member?.berlaku_sampai))
  const [isEkspor, setIsEkspor] = useState<boolean>(Boolean(member?.is_ekspor))
  const [negaraTujuan, setNegaraTujuan] = useState<string[]>(member?.negara_tujuan_ekspor ?? [])
  const [customNegara, setCustomNegara] = useState('')
  const [nilaiEksporUsd, setNilaiEksporUsd] = useState<number>(Number(member?.nilai_ekspor_usd ?? 0) || 0)
  const [logoInfo, setLogoInfo] = useState<CompressedLogoResult | null>(null)
  const [compressingLogo, setCompressingLogo] = useState(false)
  const [doc, setDoc] = useState<File | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }))
  const bind = (k: keyof FormState) => ({
    value: f[k],
    onChange: (e: { target: { value: string } }) => set(k, e.target.value as never),
  })

  const handleLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setLogoInfo(null)
    if (!file) {
      setErrors((p) => ({ ...p, logo: undefined }))
      return
    }
    if (!LOGO_TYPES[file.type]) {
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
      setErrors((p) => ({
        ...p,
        logo: err instanceof Error ? err.message : 'Gagal mengompres logo.',
      }))
    } finally {
      setCompressingLogo(false)
    }
  }

  const handleDocChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    if (!file) {
      setDoc(null)
      setErrors((p) => ({ ...p, doc: undefined }))
      return
    }
    if (file.type !== 'application/pdf') {
      setDoc(null)
      setErrors((p) => ({ ...p, doc: 'Dokumen legalitas harus berformat PDF.' }))
      return
    }
    if (file.size > MAX_DOC) {
      setDoc(null)
      const msg = `Ukuran file PDF (${formatFileSize(file.size)}) melebihi batas maksimal 500 KB. Silakan kompres PDF terlebih dahulu.`
      setErrors((p) => ({ ...p, doc: msg }))
      toast.error(msg)
      return
    }
    setDoc(file)
    setErrors((p) => ({ ...p, doc: undefined }))
  }

  const toggleNegara = (country: string) => {
    setNegaraTujuan((prev) =>
      prev.includes(country) ? prev.filter((c) => c !== country) : [...prev, country],
    )
  }

  const addCustomNegara = () => {
    const clean = customNegara.trim()
    if (!clean) return
    if (!negaraTujuan.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setNegaraTujuan((prev) => [...prev, clean])
    }
    setCustomNegara('')
  }

  const handleNegaraKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addCustomNegara()
    }
  }

  const handleSetEkspor = (val: boolean) => {
    setIsEkspor(val)
    if (!val) {
      setNegaraTujuan([])
      setCustomNegara('')
      setNilaiEksporUsd(0)
    }
  }

  const prepare = (src: FormState): FormState => {
    const terbit = src.tanggal_terbit_kta
    const terbitDate = parseDateOnly(terbit)
    return {
      ...src,
      nama_perusahaan: formatCompanyInput(src.nama_perusahaan, src.badan_usaha),
      website_url: normalizeUrl(src.website_url),
      katalog_url: normalizeUrl(src.katalog_url),
      berlaku_sampai: src.berlaku_sampai || (terbitDate ? toIsoDate(addYears(terbitDate, 4)) : ''),
    }
  }

  const submitWith = async (f: FormState) => {
    if (compressingLogo) {
      toast.error('Tunggu proses kompresi logo selesai.')
      return
    }
    const logoFile = logoInfo?.file ?? null
    const errs = validate(f, logoFile, doc)
    setErrors(errs)
    if (Object.keys(errs).length) {
      toast.error('Periksa kembali isian formulir.')
      return
    }
    if (isAdminDpd && !lockedDpd) {
      toast.error('Akun Anda belum terhubung ke DPD manapun.')
      return
    }
    setBusy(true)
    const dpdId = lockedDpd || f.dpd_id
    const uploaded: { bucket: string; path: string }[] = []
    try {
      let logoUrl = member?.logo_url ?? null
      let docPath = member?.dokumen_legalitas_url ?? null

      if (logoFile) {
        const ext = LOGO_TYPES[logoFile.type] ?? 'webp'
        const path = `${dpdId}/${crypto.randomUUID()}.${ext}`
        const { error } = await supabase.storage
          .from('himki-logos')
          .upload(path, logoFile, { contentType: logoFile.type })
        if (error) throw new Error(`Upload logo gagal: ${error.message}`)
        uploaded.push({ bucket: 'himki-logos', path })
        logoUrl = supabase.storage.from('himki-logos').getPublicUrl(path).data.publicUrl
      }
      if (doc) {
        const path = `${dpdId}/${crypto.randomUUID()}.pdf`
        const { error } = await supabase.storage
          .from('himki-legalitas')
          .upload(path, doc, { contentType: 'application/pdf' })
        if (error) throw new Error(`Upload dokumen gagal: ${error.message}`)
        uploaded.push({ bucket: 'himki-legalitas', path })
        docPath = path
      }

      const payload: AnggotaInput = {
        nomor_anggota: f.nomor_anggota.trim(),
        nama_perusahaan: f.nama_perusahaan.trim(),
        badan_usaha: f.badan_usaha as BadanUsaha,
        skala_usaha: f.skala_usaha as SkalaUsaha,
        dpd_id: dpdId,
        alamat_lengkap: f.alamat_lengkap.trim(),
        kota_kabupaten: f.kota_kabupaten.trim(),
        email_utama: f.email_utama.trim(),
        telepon_pic: f.telepon_pic.trim(),
        nama_pic: f.nama_pic.trim(),
        website_url: f.website_url.trim() || null,
        katalog_url: f.katalog_url.trim() || null,
        status_keanggotaan: f.status_keanggotaan as StatusKeanggotaan,
        logo_url: logoUrl,
        dokumen_legalitas_url: docPath,
        tanggal_terbit_kta: f.tanggal_terbit_kta || null,
        berlaku_sampai: f.berlaku_sampai || null,
        is_ekspor: isEkspor,
        negara_tujuan_ekspor: isEkspor ? negaraTujuan : [],
        nilai_ekspor_usd: isEkspor ? nilaiEksporUsd : 0,
      }

      const { error } = member
        ? await supabase.from('anggota').update(payload).eq('id', member.id)
        : await supabase.from('anggota').insert(payload)
      if (error) {
        if (error.code === '23505') throw new Error('Nomor anggota sudah digunakan.')
        throw new Error(error.message)
      }

      // Bersihkan file lama yang sudah diganti (best effort)
      if (member && logoFile && member.logo_url) {
        const marker = '/himki-logos/'
        const idx = member.logo_url.indexOf(marker)
        if (idx >= 0) await supabase.storage.from('himki-logos').remove([member.logo_url.slice(idx + marker.length)])
      }
      if (member && doc && member.dokumen_legalitas_url) {
        await supabase.storage.from('himki-legalitas').remove([member.dokumen_legalitas_url])
      }

      toast.success(member ? 'Data anggota berhasil diperbarui.' : 'Anggota baru berhasil ditambahkan.')
      onSaved()
    } catch (e) {
      for (const u of uploaded) await supabase.storage.from(u.bucket).remove([u.path])
      toast.error(e instanceof Error ? e.message : 'Terjadi kesalahan saat menyimpan.')
      setBusy(false)
    }
  }

  const onSubmit = (ev: FormEvent) => {
    ev.preventDefault()
    const fv = prepare(f)
    setF(fv)
    void submitWith(fv)
  }

  const err = (k: keyof Errors) => errors[k]
  const selectCls = 'input-base'

  return (
    <Modal
      title={member ? 'Edit Anggota' : 'Tambah Anggota'}
      onClose={busy ? () => undefined : onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">
            Batal
          </button>
          <button type="submit" form="member-form" disabled={busy || compressingLogo} className="btn-primary">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {member ? 'Simpan Perubahan' : 'Tambah Anggota'}
          </button>
        </>
      }
    >
      <form id="member-form" onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Nomor Anggota *" error={err('nomor_anggota')}>
          <input className="input-base" {...bind('nomor_anggota')} />
        </Field>
        <Field label="Nama Perusahaan *" error={err('nama_perusahaan')}>
          <input
            className="input-base"
            {...bind('nama_perusahaan')}
            onBlur={() => set('nama_perusahaan', formatCompanyInput(f.nama_perusahaan, f.badan_usaha))}
          />
        </Field>
        <Field label="Badan Usaha *" error={err('badan_usaha')}>
          <select
            className={selectCls}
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
            {BADAN_USAHA.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Skala Usaha *" error={err('skala_usaha')}>
          <select className={selectCls} {...bind('skala_usaha')}>
            <option value="">Pilih…</option>
            {SKALA_USAHA.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="DPD *" error={err('dpd_id')}>
          <select className={selectCls} {...bind('dpd_id')} disabled={isAdminDpd}>
            <option value="">Pilih DPD…</option>
            {dpds.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Status Keanggotaan *" error={err('status_keanggotaan')}>
          <select className={selectCls} {...bind('status_keanggotaan')}>
            <option value="">Pilih…</option>
            {STATUS_KEANGGOTAAN.map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Alamat Lengkap *" error={err('alamat_lengkap')} full>
          <textarea rows={2} className="input-base" {...bind('alamat_lengkap')} />
        </Field>
        <Field label="Kota/Kabupaten *" error={err('kota_kabupaten')}>
          <input className="input-base" {...bind('kota_kabupaten')} />
        </Field>
        <Field label="Nama PIC *" error={err('nama_pic')}>
          <input className="input-base" {...bind('nama_pic')} />
        </Field>
        <Field label="Email Utama *" error={err('email_utama')}>
          <input type="email" className="input-base" {...bind('email_utama')} />
        </Field>
        <Field label="Telepon PIC *" error={err('telepon_pic')}>
          <input type="tel" className="input-base" placeholder="0812-3456-7890" {...bind('telepon_pic')} />
        </Field>
        <Field label="Website" error={err('website_url')}>
          <input
            className="input-base"
            placeholder="contoh: namaperusahaan.com"
            inputMode="url"
            {...bind('website_url')}
            onBlur={() => set('website_url', normalizeUrl(f.website_url))}
          />
        </Field>
        <Field label="Katalog" error={err('katalog_url')}>
          <input
            className="input-base"
            placeholder="contoh: namaperusahaan.com/katalog"
            inputMode="url"
            {...bind('katalog_url')}
            onBlur={() => set('katalog_url', normalizeUrl(f.katalog_url))}
          />
        </Field>
        <Field label="Tanggal Terbit KTA (opsional)" error={err('tanggal_terbit_kta')}>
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
        <Field label="Berlaku Sampai (default +4 tahun)" error={err('berlaku_sampai')}>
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
        {/* Bagian Informasi Orientasi Pasar & Ekspor */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/70 sm:col-span-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#08473F] dark:text-[#2DD4BF]">
            <Globe className="h-4 w-4" />
            Informasi Orientasi Pasar &amp; Ekspor
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-medium transition ${
                !isEkspor
                  ? 'border-[#0D6E62] bg-white text-[#08473F] shadow-sm dark:border-[#2DD4BF] dark:bg-[#132421] dark:text-[#2DD4BF]'
                  : 'border-slate-200 bg-white/60 text-slate-600 dark:border-[#1F3834] dark:bg-[#132421]/40 dark:text-slate-300'
              }`}
            >
              <input
                type="radio"
                name="orientasi-pasar"
                checked={!isEkspor}
                onChange={() => handleSetEkspor(false)}
                className="accent-[#0D6E62]"
              />
              Pasar Lokal (Domestik)
            </label>
            <label
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-medium transition ${
                isEkspor
                  ? 'border-[#0D6E62] bg-white text-[#08473F] shadow-sm dark:border-[#2DD4BF] dark:bg-[#132421] dark:text-[#2DD4BF]'
                  : 'border-slate-200 bg-white/60 text-slate-600 dark:border-[#1F3834] dark:bg-[#132421]/40 dark:text-slate-300'
              }`}
            >
              <input
                type="radio"
                name="orientasi-pasar"
                checked={isEkspor}
                onChange={() => handleSetEkspor(true)}
                className="accent-[#0D6E62]"
              />
              Eksportir (Ekspor ke Luar Negeri)
            </label>
          </div>

          {isEkspor && (
            <div className="space-y-4 border-t border-slate-200 pt-3 dark:border-[#1F3834]">
              {/* Negara Tujuan Ekspor */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Negara Tujuan Ekspor
                </label>

                {negaraTujuan.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-1.5">
                    {negaraTujuan.map((c) => (
                      <span
                        key={c}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0D6E62] px-2.5 py-1 text-xs font-medium text-white dark:bg-[#D4A338] dark:text-[#08473F]"
                      >
                        {c}
                        <button
                          type="button"
                          onClick={() => toggleNegara(c)}
                          aria-label={`Hapus ${c}`}
                          className="rounded-full p-0.5 hover:bg-black/15"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {NEGARA_EKSPOR_POPULER.map((c) => {
                    const active = negaraTujuan.includes(c)
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleNegara(c)}
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-[#0D6E62] bg-teal-50 text-[#0D6E62] dark:border-[#2DD4BF] dark:bg-teal-500/20 dark:text-[#2DD4BF]'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-300'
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
                    onKeyDown={handleNegaraKeyDown}
                    placeholder="Tambah negara lain lalu tekan Enter…"
                    className="input-base py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addCustomNegara}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah
                  </button>
                </div>
              </div>

              {/* Nilai Ekspor per Tahun (USD) */}
              <div>
                <label htmlFor="nilai-ekspor-usd" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Rata-rata Nilai Ekspor per Tahun (USD)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    USD $
                  </span>
                  <input
                    id="nilai-ekspor-usd"
                    type="text"
                    inputMode="numeric"
                    value={nilaiEksporUsd > 0 ? nilaiEksporUsd.toLocaleString('id-ID') : ''}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '')
                      setNilaiEksporUsd(digits ? Number(digits) : 0)
                    }}
                    placeholder="150.000"
                    className="input-base pl-16 font-medium"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <Field label="Logo Perusahaan (PNG/JPG/WebP, kompres otomatis maks 400×400px)" error={err('logo')}>
          <div className="flex items-center gap-3">
            {member?.logo_url && !logoInfo && <CompanyLogo url={member.logo_url} name={member.nama_perusahaan} />}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleLogoChange(e)}
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-white dark:file:bg-gold dark:file:text-navy-900"
            />
          </div>
          {compressingLogo && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" /> Mengompres logo otomatis…
            </p>
          )}
          {logoInfo && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              Dikompres: {formatFileSize(logoInfo.originalSize)} → <strong>{formatFileSize(logoInfo.compressedSize)}</strong> ({logoInfo.width}×{logoInfo.height}px)
            </p>
          )}
        </Field>
        <Field label="Dokumen Legalitas NIB/Akta (PDF, maks 500 KB)" error={err('doc')}>
          <input
            type="file"
            accept="application/pdf"
            onChange={handleDocChange}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-white dark:file:bg-gold dark:file:text-navy-900"
          />
          {doc ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              Siap diunggah: {doc.name} ({formatFileSize(doc.size)})
            </p>
          ) : member?.dokumen_legalitas_url && !err('doc') ? (
            <p className="mt-1 text-xs text-slate-500">Dokumen sudah ada; pilih PDF baru (maks 500 KB) untuk menggantinya.</p>
          ) : !err('doc') ? (
            <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
              <AlertTriangle className="h-3 w-3 shrink-0" /> Hemat storage: batas dokumen PDF 500 KB.
            </p>
          ) : null}
        </Field>
      </form>
    </Modal>
  )
}
