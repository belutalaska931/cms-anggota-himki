import type { Anggota } from '../types/anggota'
import { formatCompanyName } from './formatCompany'

export interface WixAnggotaRecord {
  title: string
  dpd: string
  alamat: string
  email: string
  website: string
  katalog: string
  logo: string
}

// Proteksi penuh CSV Formula Injection (OWASP): awalan =, +, -, @, \t, \r (termasuk setelah spasi awal)
const FORMULA_TRIGGER_RE = /^[\t\r ]*[=+\-@]|^[\t\r]/

export function escapeCsvCell(value: string | null | undefined): string {
  const raw = (value ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const str = FORMULA_TRIGGER_RE.test(raw) ? `'${raw}` : raw
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function formatDateStamp(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function exportAnggotaToCsv(rows: Anggota[], dpdName: (id: string) => string): void {
  const headers = [
    'Nomor Anggota',
    'Nama Perusahaan',
    'Badan Usaha',
    'Skala Usaha',
    'DPD',
    'Kota/Kabupaten',
    'Alamat Lengkap',
    'Nama PIC',
    'Email Utama',
    'Telepon PIC',
    'Website',
    'Katalog',
    'Status Keanggotaan',
    'Orientasi Pasar',
    'Negara Tujuan Ekspor',
    'Nilai Ekspor USD/Tahun',
    'Logo URL',
  ]

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((m) =>
      [
        m.nomor_anggota,
        formatCompanyName(m.nama_perusahaan, m.badan_usaha),
        m.badan_usaha,
        m.skala_usaha,
        dpdName(m.dpd_id),
        m.kota_kabupaten,
        m.alamat_lengkap,
        m.nama_pic,
        m.email_utama,
        m.telepon_pic,
        m.website_url ?? '',
        m.katalog_url ?? '',
        m.status_keanggotaan,
        m.is_ekspor ? 'Eksportir' : 'Pasar Lokal',
        m.is_ekspor ? (m.negara_tujuan_ekspor ?? []).join('; ') : '',
        m.is_ekspor ? String(Number(m.nilai_ekspor_usd ?? 0) || 0) : '0',
        m.logo_url ?? '',
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ]

  // UTF-8 BOM agar karakter dan kolom rapi saat dibuka langsung di Microsoft Excel
  const csvContent = `\uFEFF${lines.join('\r\n')}`
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  triggerDownload(blob, `data-anggota-himki-${formatDateStamp()}.csv`)
}

export function exportAnggotaToWixJson(rows: Anggota[], dpdName: (id: string) => string): void {
  const payload: WixAnggotaRecord[] = rows.map((m) => ({
    title: formatCompanyName(m.nama_perusahaan, m.badan_usaha),
    dpd: dpdName(m.dpd_id),
    alamat: m.alamat_lengkap,
    email: m.email_utama,
    website: m.website_url ?? '',
    katalog: m.katalog_url ?? '',
    logo: m.logo_url ?? '',
  }))

  const jsonContent = JSON.stringify(payload, null, 2)
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' })
  triggerDownload(blob, `wix-MasterAnggotaHIMKIdataset-${formatDateStamp()}.json`)
}
