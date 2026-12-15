import { parseCsvText } from './importAnggota'
import {
  normalizeInstagramHandle,
  normalizeYouthKategori,
  YOUTH_KATEGORI_PERAN,
} from '../types/youth'
import type { YouthKategoriPeran, YouthMember, YouthMemberInput } from '../types/youth'
import type { Dpd } from '../types'

export const YOUTH_CSV_HEADERS = [
  'nama_lengkap',
  'dpd',
  'nama_usaha',
  'kategori_peran',
  'no_whatsapp',
  'instagram',
  'keterangan',
] as const

export interface ParsedYouthImportRow {
  rowNumber: number
  raw: Record<string, string>
  payload: YouthMemberInput | null
  dpdName: string
  errors: string[]
}

// Proteksi penuh CSV Formula Injection (OWASP): awalan =, +, -, @, \t, \r (termasuk setelah spasi awal)
const FORMULA_TRIGGER_RE = /^[\t\r ]*[=+\-@]|^[\t\r]/

function escapeCsvCell(value: string | null | undefined): string {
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

function normalizeKey(s: string): string {
  return s
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function normalizeDpdLabel(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/^dpd\s+(himki\s+)?/i, '')
    .replace(/\s+/g, ' ')
}

function buildDpdMatcher(dpds: Dpd[]) {
  const byId = new Map<string, Dpd>()
  const byExact = new Map<string, Dpd>()
  const byClean = new Map<string, Dpd>()

  for (const d of dpds) {
    byId.set(d.id.toLowerCase(), d)
    byExact.set(d.name.trim().toLowerCase(), d)
    byClean.set(normalizeDpdLabel(d.name), d)
  }

  return (input: string): Dpd | null => {
    const raw = input.trim().toLowerCase()
    if (!raw) return null
    const clean = normalizeDpdLabel(input)
    const direct = byId.get(raw) ?? byExact.get(raw) ?? byClean.get(clean)
    if (direct) return direct
    const partial = dpds.filter((d) => {
      const c = normalizeDpdLabel(d.name)
      return c.includes(clean) || clean.includes(c)
    })
    return partial.length === 1 ? partial[0] : null
  }
}

const YOUTH_HEADER_ALIASES: Record<string, string> = {
  nama_lengkap: 'nama_lengkap',
  nama: 'nama_lengkap',
  nama_anggota: 'nama_lengkap',
  dpd: 'dpd',
  dpd_wilayah: 'dpd',
  wilayah_dpd: 'dpd',
  nama_dpd: 'dpd',
  dpd_id: 'dpd',
  nama_usaha: 'nama_usaha',
  perusahaan: 'nama_usaha',
  perusahaan_usaha: 'nama_usaha',
  nama_perusahaan: 'nama_usaha',
  usaha: 'nama_usaha',
  kategori_peran: 'kategori_peran',
  kategori: 'kategori_peran',
  peran: 'kategori_peran',
  no_whatsapp: 'no_whatsapp',
  whatsapp: 'no_whatsapp',
  no_wa: 'no_whatsapp',
  wa: 'no_whatsapp',
  telepon: 'no_whatsapp',
  no_hp: 'no_whatsapp',
  hp: 'no_whatsapp',
  instagram: 'instagram',
  ig: 'instagram',
  akun_instagram: 'instagram',
  keterangan: 'keterangan',
  afiliasi: 'keterangan',
  keterangan_afiliasi: 'keterangan',
  catatan: 'keterangan',
}

function matchStrictOrSmartKategori(raw: string): YouthKategoriPeran | null {
  const trimmed = raw.trim()
  if (!trimmed) return 'Anggota Youth'
  const exact = YOUTH_KATEGORI_PERAN.find((opt) => opt.toLowerCase() === trimmed.toLowerCase())
  if (exact) return exact
  return normalizeYouthKategori(trimmed)
}

export function validateYouthImportCsv(
  text: string,
  dpds: Dpd[],
  lockedDpdId: string,
): { rows: ParsedYouthImportRow[]; headerError: string | null } {
  const matrix = parseCsvText(text)
  if (matrix.length < 2) {
    return {
      rows: [],
      headerError: 'File CSV kosong atau hanya berisi header tanpa baris data.',
    }
  }

  const rawHeaders = matrix[0]
  const colKeys = rawHeaders.map((h) => YOUTH_HEADER_ALIASES[normalizeKey(h)] ?? normalizeKey(h))

  if (!colKeys.includes('nama_lengkap')) {
    return {
      rows: [],
      headerError:
        'Header wajib "nama_lengkap" tidak ditemukan. Unduh Template CSV Youth agar format kolom sesuai.',
    }
  }

  const matchDpd = buildDpdMatcher(dpds)
  const lockedDpdObj = lockedDpdId ? dpds.find((d) => d.id === lockedDpdId) ?? null : null
  const parsedRows: ParsedYouthImportRow[] = []

  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i]
    const raw: Record<string, string> = {}
    for (let c = 0; c < colKeys.length; c++) {
      const k = colKeys[c]
      if (k) {
        const cleaned = (cells[c] ?? '').replace(/^'(?=[=+\-@\t\r])/, '').trim()
        raw[k] = cleaned
      }
    }

    const errors: string[] = []
    const nama = (raw.nama_lengkap ?? '').trim()
    if (!nama) errors.push('nama_lengkap kosong')

    let matchedDpd: Dpd | null = null
    if (lockedDpdId) {
      const fromCsv = raw.dpd ? matchDpd(raw.dpd) : null
      if (raw.dpd && (!fromCsv || fromCsv.id !== lockedDpdId)) {
        errors.push(`DPD "${raw.dpd}" di luar wilayah Anda (${lockedDpdObj?.name ?? 'DPD terkunci'})`)
      } else {
        matchedDpd = lockedDpdObj
        if (!matchedDpd) errors.push('Akun Admin DPD belum terhubung ke wilayah DPD')
      }
    } else {
      matchedDpd = matchDpd(raw.dpd ?? '')
      if (!matchedDpd) {
        errors.push(`DPD "${raw.dpd || '(kosong)'}" tidak cocok dengan daftar DPD HIMKI`)
      }
    }

    const kategori = matchStrictOrSmartKategori(raw.kategori_peran ?? '') ?? 'Anggota Youth'
    const namaUsaha = (raw.nama_usaha ?? '').trim() || '-'
    const waRaw = (raw.no_whatsapp ?? '').trim()
    const noWhatsapp = waRaw && waRaw !== '-' ? waRaw : null

    const igRaw = (raw.instagram ?? '').trim()
    const cleanIg = normalizeInstagramHandle(igRaw)
    const instagram = cleanIg ? `@${cleanIg}` : igRaw && igRaw !== '-' ? igRaw : null

    const ketRaw = (raw.keterangan ?? '').trim()
    const keterangan = ketRaw && ketRaw !== '-' ? ketRaw : null

    const payload: YouthMemberInput | null =
      errors.length === 0 && matchedDpd
        ? {
            nama_lengkap: nama,
            dpd_id: matchedDpd.id,
            nama_usaha: namaUsaha,
            kategori_peran: kategori,
            no_whatsapp: noWhatsapp,
            instagram,
            keterangan,
          }
        : null

    parsedRows.push({
      rowNumber: i + 1,
      raw,
      payload,
      dpdName: matchedDpd?.name ?? (raw.dpd || '-'),
      errors,
    })
  }

  return { rows: parsedRows, headerError: null }
}

export function downloadYouthTemplateCsv(dpds: Dpd[], lockedDpdId?: string): void {
  const locked = lockedDpdId ? dpds.find((d) => d.id === lockedDpdId) : undefined
  const sampleDpd1 = locked?.name ?? dpds[0]?.name ?? 'DPD Jawa Tengah'
  const sampleDpd2 = locked?.name ?? dpds[1]?.name ?? sampleDpd1

  const sampleRows = [
    YOUTH_CSV_HEADERS.join(','),
    [
      'Raka Pratama',
      sampleDpd1,
      'CV. Kayu Muda Studio',
      'Pengusaha / Owner',
      '081234567890',
      '@kayumudastudio',
      'Fokus furnitur minimalis & ekspor Eropa',
    ]
      .map(escapeCsvCell)
      .join(','),
    [
      'Nadia Kusuma',
      sampleDpd2,
      'PT. Nusantara Rotan',
      'Generasi Penerus / Afiliasi',
      '081398765432',
      '@nadiakusuma.id',
      'Generasi ke-2 PT. Nusantara Rotan',
    ]
      .map(escapeCsvCell)
      .join(','),
  ]

  const csvContent = `\uFEFF${sampleRows.join('\r\n')}`
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  triggerDownload(blob, 'template-import-youth-himki.csv')
}

export function exportYouthToCsv(rows: YouthMember[], dpdName: (id: string | null) => string): void {
  const headers = [
    'Nama Lengkap',
    'Perusahaan / Usaha',
    'DPD Wilayah',
    'Kategori Peran',
    'Nomor WhatsApp',
    'Instagram',
    'Keterangan / Afiliasi',
  ]

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((y) =>
      [
        y.nama_lengkap,
        y.nama_usaha || '-',
        dpdName(y.dpd_id),
        y.kategori_peran || 'Anggota Youth',
        y.no_whatsapp ?? '',
        y.instagram ?? '',
        y.keterangan ?? '',
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ]

  const csvContent = `\uFEFF${lines.join('\r\n')}`
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  triggerDownload(blob, `data-youth-himki-${formatDateStamp()}.csv`)
}
