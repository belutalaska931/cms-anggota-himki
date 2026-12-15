import { BADAN_USAHA, SKALA_USAHA, STATUS_KEANGGOTAAN } from '../types/anggota'
import type { AnggotaInput, BadanUsaha, SkalaUsaha, StatusKeanggotaan } from '../types/anggota'
import type { Dpd } from '../types'

export const IMPORT_TEMPLATE_HEADERS = [
  'nomor_anggota',
  'nama_perusahaan',
  'badan_usaha',
  'skala_usaha',
  'dpd',
  'alamat_lengkap',
  'kota_kabupaten',
  'email_utama',
  'telepon_pic',
  'nama_pic',
  'website_url',
  'katalog_url',
  'status_keanggotaan',
  'is_ekspor',
  'negara_tujuan_ekspor',
  'nilai_ekspor_usd',
] as const

export interface ParsedImportRow {
  rowNumber: number
  raw: Record<string, string>
  payload: AnggotaInput | null
  dpdName: string
  errors: string[]
}

function normalizeKey(s: string): string {
  return s
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function detectDelimiter(text: string): ',' | ';' {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  let commas = 0
  let semis = 0
  let inQuotes = false
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i]
    if (ch === '"') inQuotes = !inQuotes
    else if (!inQuotes) {
      if (ch === ',') commas++
      else if (ch === ';') semis++
    }
  }
  return semis > commas ? ';' : ','
}

/** Parser CSV sesuai RFC 4180 dengan deteksi otomatis delimiter koma / titik koma (Excel ID). */
export function parseCsvText(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '')
  const delimiter = detectDelimiter(clean)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    const next = clean[i + 1]
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\r' && next === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      i++
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

function matchEnum<T extends string>(raw: string, allowed: readonly T[]): T | null {
  const needle = raw.trim().toLowerCase()
  if (!needle) return null
  return allowed.find((v) => v.toLowerCase() === needle) ?? null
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
    // Pencocokan parsial aman (hanya jika 1 kandidat unik)
    const partial = dpds.filter((d) => {
      const c = normalizeDpdLabel(d.name)
      return c.includes(clean) || clean.includes(c)
    })
    return partial.length === 1 ? partial[0] : null
  }
}

const HEADER_ALIASES: Record<string, string> = {
  nomor_anggota: 'nomor_anggota',
  no_anggota: 'nomor_anggota',
  nama_perusahaan: 'nama_perusahaan',
  perusahaan: 'nama_perusahaan',
  badan_usaha: 'badan_usaha',
  skala_usaha: 'skala_usaha',
  skala: 'skala_usaha',
  dpd: 'dpd',
  nama_dpd: 'dpd',
  dpd_id: 'dpd',
  wilayah_dpd: 'dpd',
  alamat_lengkap: 'alamat_lengkap',
  alamat: 'alamat_lengkap',
  kota_kabupaten: 'kota_kabupaten',
  kota: 'kota_kabupaten',
  kabupaten: 'kota_kabupaten',
  email_utama: 'email_utama',
  email: 'email_utama',
  telepon_pic: 'telepon_pic',
  telepon: 'telepon_pic',
  no_hp: 'telepon_pic',
  hp_pic: 'telepon_pic',
  nama_pic: 'nama_pic',
  pic: 'nama_pic',
  website_url: 'website_url',
  website: 'website_url',
  katalog_url: 'katalog_url',
  katalog: 'katalog_url',
  status_keanggotaan: 'status_keanggotaan',
  status: 'status_keanggotaan',
  is_ekspor: 'is_ekspor',
  orientasi_pasar: 'is_ekspor',
  ekspor: 'is_ekspor',
  negara_tujuan_ekspor: 'negara_tujuan_ekspor',
  negara_ekspor: 'negara_tujuan_ekspor',
  nilai_ekspor_usd: 'nilai_ekspor_usd',
  nilai_ekspor: 'nilai_ekspor_usd',
  logo_url: 'logo_url',
}

const isValidHttpUrl = (v: string): boolean => {
  try {
    const u = new URL(v)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

export function validateImportCsv(
  text: string,
  dpds: Dpd[],
  lockedDpdId: string,
  overrideDpdId?: string,
): { rows: ParsedImportRow[]; headerError: string | null } {
  const matrix = parseCsvText(text)
  if (matrix.length < 2) {
    return {
      rows: [],
      headerError: 'File CSV kosong atau hanya berisi header tanpa baris data.',
    }
  }

  const rawHeaders = matrix[0]
  const colKeys = rawHeaders.map((h) => HEADER_ALIASES[normalizeKey(h)] ?? normalizeKey(h))
  const requiredHeaders = ['nomor_anggota', 'nama_perusahaan']
  const missing = requiredHeaders.filter((req) => !colKeys.includes(req))
  if (missing.length > 0) {
    return {
      rows: [],
      headerError: `Header wajib tidak ditemukan: ${missing.join(', ')}. Gunakan Template CSV agar format sesuai.`,
    }
  }

  const matchDpd = buildDpdMatcher(dpds)
  const lockedDpdObj = lockedDpdId ? dpds.find((d) => d.id === lockedDpdId) ?? null : null
  const overrideDpdObj = overrideDpdId ? dpds.find((d) => d.id === overrideDpdId) ?? null : null
  const seenNumbers = new Set<string>()
  const parsedRows: ParsedImportRow[] = []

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
    const nomor = raw.nomor_anggota ?? ''
    const nama = raw.nama_perusahaan ?? ''

    if (!nomor) errors.push('nomor_anggota kosong')
    else {
      const key = nomor.toLowerCase()
      if (seenNumbers.has(key)) errors.push('nomor_anggota duplikat di dalam CSV')
      seenNumbers.add(key)
    }
    if (!nama) errors.push('nama_perusahaan kosong')

    const badan: BadanUsaha | null = matchEnum(raw.badan_usaha || 'PT', BADAN_USAHA)
    if (!badan) errors.push(`badan_usaha "${raw.badan_usaha}" tidak valid (${BADAN_USAHA.join('/')})`)

    const skala: SkalaUsaha | null = matchEnum(raw.skala_usaha || 'UMKM', SKALA_USAHA)
    if (!skala) errors.push(`skala_usaha "${raw.skala_usaha}" tidak valid (${SKALA_USAHA.join('/')})`)

    const status: StatusKeanggotaan | null = matchEnum(
      raw.status_keanggotaan || 'Aktif',
      STATUS_KEANGGOTAAN,
    )
    if (!status) {
      errors.push(`status_keanggotaan "${raw.status_keanggotaan}" tidak valid`)
    }

    let matchedDpd: Dpd | null = null
    if (overrideDpdId) {
      matchedDpd = overrideDpdObj
      if (!matchedDpd) {
        errors.push('Wilayah DPD tujuan penggantian belum dipilih')
      }
    } else if (lockedDpdId) {
      const fromCsv = raw.dpd ? matchDpd(raw.dpd) : null
      if (raw.dpd && (!fromCsv || fromCsv.id !== lockedDpdId)) {
        errors.push(`DPD "${raw.dpd}" di luar wilayah Anda (${lockedDpdObj?.name ?? 'DPD terkunci'})`)
      } else {
        matchedDpd = lockedDpdObj
      }
    } else {
      matchedDpd = matchDpd(raw.dpd ?? '')
      if (!matchedDpd) {
        errors.push(`DPD "${raw.dpd || '(kosong)'}" tidak cocok dengan daftar 18 DPD`)
      }
    }

    const alamat = raw.alamat_lengkap || '-'
    const kota = raw.kota_kabupaten || '-'
    const namaPic = raw.nama_pic || '-'
    const email = raw.email_utama ?? ''
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('format email_utama tidak valid')
    }
    const telepon = raw.telepon_pic ?? ''

    const normalizeUrl = (u: string): string | null => {
      if (!u) return null
      const prefixed = /^https?:\/\//i.test(u) ? u : `https://${u}`
      return isValidHttpUrl(prefixed) ? prefixed : null
    }
    const websiteUrl = raw.website_url ? normalizeUrl(raw.website_url) : null
    if (raw.website_url && !websiteUrl) errors.push('website_url tidak valid')
    const katalogUrl = raw.katalog_url ? normalizeUrl(raw.katalog_url) : null
    if (raw.katalog_url && !katalogUrl) errors.push('katalog_url tidak valid')
    const logoUrl = raw.logo_url ? normalizeUrl(raw.logo_url) : null

    const rawEkspor = (raw.is_ekspor ?? '').trim().toLowerCase()
    const isEkspor = ['true', 'ya', 'yes', '1', 'eksportir', 'ekspor'].includes(rawEkspor)
    const negaraTujuan = isEkspor
      ? (raw.negara_tujuan_ekspor ?? '')
          .split(/[;|]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : []
    const nilaiDigits = (raw.nilai_ekspor_usd ?? '').replace(/[^\d]/g, '')
    const nilaiEksporUsd = isEkspor && nilaiDigits ? Number(nilaiDigits) : 0

    const payload: AnggotaInput | null =
      errors.length === 0 && badan && skala && status && matchedDpd
        ? {
            nomor_anggota: nomor,
            nama_perusahaan: nama,
            badan_usaha: badan,
            skala_usaha: skala,
            dpd_id: matchedDpd.id,
            alamat_lengkap: alamat,
            kota_kabupaten: kota,
            email_utama: email || '-',
            telepon_pic: telepon || '-',
            nama_pic: namaPic,
            website_url: websiteUrl,
            katalog_url: katalogUrl,
            status_keanggotaan: status,
            logo_url: logoUrl,
            dokumen_legalitas_url: null,
            is_ekspor: isEkspor,
            negara_tujuan_ekspor: negaraTujuan,
            nilai_ekspor_usd: nilaiEksporUsd,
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

export function downloadImportTemplateCsv(dpds: Dpd[]): void {
  const sampleDpd1 = dpds[0]?.name ?? 'DPD Jawa Tengah'
  const sampleDpd2 = dpds[1]?.name ?? dpds[0]?.name ?? 'DPD DKI Jakarta'

  const sampleRows = [
    IMPORT_TEMPLATE_HEADERS.join(','),
    [
      'HIMKI-2026-0001',
      'PT. Koloni Timur Furniture',
      'PT',
      'Menengah',
      sampleDpd1,
      '"Jl. Industri Mebel No. 12, Jepara"',
      'Kabupaten Jepara',
      'info@kolonitimur.co.id',
      '081234567890',
      'Budi Santoso',
      'https://kolonitimur.co.id',
      'https://kolonitimur.co.id/katalog',
      'Aktif',
      'Ya',
      '"Amerika Serikat; Belanda; Jepang"',
      '250000',
    ].join(','),
    [
      'HIMKI-2026-0002',
      'CV Karya Rotan Nusantara',
      'CV',
      'UMKM',
      sampleDpd2,
      '"Jl. Raya Kerajinan Blok B4"',
      'Kota Cirebon',
      'admin@karyarotan.id',
      '081398765432',
      'Siti Aminah',
      '',
      '',
      'Pending Verifikasi',
      'Tidak',
      '',
      '0',
    ].join(','),
  ]

  const csvContent = `\uFEFF${sampleRows.join('\r\n')}`
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'template-import-anggota-himki.csv'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
