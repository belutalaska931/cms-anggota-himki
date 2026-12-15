import type { EncryptionOptions, jsPDF, jsPDFOptions } from 'jspdf'
import { supabase } from '../lib/supabase'

const BLOB_REVOKE_DELAY_MS = 60_000 // 60 detik

export interface PdfProtectionOptions {
  title: string
  scope: string
  dataSignature: string
}

export interface PdfProtectionResult {
  fingerprint: string
  createdAtIso: string
}

export interface OfficialPdfFooterOptions {
  fingerprint: string
  exportTimestamp: string
  marginX?: number
  sourceText?: string
}

export interface ProtectedKtaPdfOptions {
  element: HTMLElement
  width: number
  height: number
  memberId: string
  nomorAnggota: string
  namaPerusahaan: string
  dpdName: string
  mode?: 'download' | 'preview'
}

/**
 * Buat konfigurasi enkripsi PDF resmi HIMKI:
 * - Dokumen dapat dibuka tanpa password user (userPassword: '')
 * - Owner password acak (UUID) mencegah modifikasi struktur/teks tanpa izin
 * - Hanya mengizinkan cetak & salin (userPermissions: ['print', 'copy'])
 */
export function createProtectedPdfEncryption(): EncryptionOptions {
  const ownerPassword =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `HIMKI-${Date.now()}-${Math.random().toString(36).slice(2)}`

  return {
    userPassword: '',
    ownerPassword,
    userPermissions: ['print', 'copy'],
  }
}

/**
 * Buat instance jsPDF baru yang langsung dilengkapi enkripsi proteksi HIMKI.
 */
export async function createProtectedJsPdf(
  options: Omit<jsPDFOptions, 'encryption'> = {},
): Promise<jsPDF> {
  const { jsPDF: JsPdfCtor } = await import('jspdf')
  return new JsPdfCtor({
    compress: true,
    ...options,
    encryption: createProtectedPdfEncryption(),
  })
}

/** Hitung sidik jari SHA-256 (format HMK-DOC-XXXXXXXXXXXX) menggunakan Web Crypto API. */
export async function computeDocumentFingerprint(
  title: string,
  scope: string,
  dataSignature: string,
): Promise<string> {
  const payload = `${title}|${scope}|${dataSignature}|DPP-HIMKI`

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload)
    const digest = await crypto.subtle.digest('SHA-256', encoded)
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
    return `HMK-DOC-${hex.slice(0, 12)}`
  }

  // Fallback deterministik hanya bila dijalankan di konteks non-HTTPS lokal tanpa crypto.subtle
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < payload.length; i++) {
    const c = payload.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0
  }
  const fallbackHex = `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(4, '0')}`
    .slice(0, 12)
    .toUpperCase()
  return `HMK-DOC-${fallbackHex}`
}

/**
 * Fungsi B: Terapkan metadata resmi HIMKI + sidik jari SHA-256 pada dokumen jsPDF.
 * Catatan: Untuk enkripsi ownerPassword aktif penuh di jsPDF, inisialisasi dokumen menggunakan
 * `createProtectedJsPdf(...)` atau `encryption: createProtectedPdfEncryption()`.
 */
export async function applyPdfProtectionAndFingerprint(
  doc: jsPDF,
  options: PdfProtectionOptions,
): Promise<PdfProtectionResult> {
  const fingerprint = await computeDocumentFingerprint(
    options.title,
    options.scope,
    options.dataSignature,
  )
  const createdAtIso = new Date().toISOString()

  doc.setProperties({
    title: options.title,
    subject: `${options.scope} | ${fingerprint}`,
    author: 'DPP HIMKI',
    creator: 'anggota.himki.id',
    keywords: `HIMKI, ${fingerprint}, ${options.scope}`,
  })

  return { fingerprint, createdAtIso }
}

/**
 * Render footer resmi HIMKI simetris 2 baris di sisi kiri & 2 baris di sisi kanan
 * (sejajar pada koordinat Y1 & Y2) pada seluruh halaman dokumen jsPDF.
 * - Kiri Baris 1 (Y1): Sumber ekspor Portal Keanggotaan HIMKI (anggota.himki.id)
 * - Kiri Baris 2 (Y2): ID Dokumen: HMK-DOC-<hash> (Hijau Tua HIMKI bold)
 * - Kanan Baris 1 (Y1): Tanggal & waktu ekspor (DD/MM/YYYY HH:mm WIB)
 * - Kanan Baris 2 (Y2): Nomor halaman (Halaman X dari Y, bold)
 */
export function applyOfficialSymmetricPdfFooter(
  doc: jsPDF,
  {
    fingerprint,
    exportTimestamp,
    marginX = 12,
    sourceText = 'Data diekspor secara resmi dari Portal Keanggotaan HIMKI (anggota.himki.id)',
  }: OfficialPdfFooterOptions,
): void {
  const totalPages = doc.getNumberOfPages()
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const contentW = pageW - marginX * 2
  const rightX = marginX + contentW

  const footerLineY = pageH - 16.0
  const y1 = pageH - 11.4
  const y2 = pageH - 7.2

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)

    // Garis pemisah footer tipis + aksen emas HIMKI
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.28)
    doc.line(marginX, footerLineY, rightX, footerLineY)
    doc.setDrawColor(212, 163, 56)
    doc.setLineWidth(0.45)
    doc.line(marginX, footerLineY, marginX + 24, footerLineY)

    // Baris 1 (Y1) — Kiri: teks sumber ekspor resmi (~8pt, abu-abu gelap)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(51, 65, 85)
    doc.text(sourceText, marginX, y1)

    // Baris 1 (Y1) — Kanan: tanggal & waktu ekspor WIB (~8pt, abu-abu sedang/gelap)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(71, 85, 105)
    doc.text(exportTimestamp, rightX, y1, { align: 'right' })

    // Baris 2 (Y2) — Kiri: ID Dokumen SHA-256 (~8pt, Hijau Tua HIMKI bold)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(6, 78, 59)
    doc.text(`ID Dokumen: ${fingerprint}`, marginX, y2)

    // Baris 2 (Y2) — Kanan: Halaman X dari Y (~8pt, tebal)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(30, 41, 59)
    doc.text(`Halaman ${p} dari ${totalPages}`, rightX, y2, { align: 'right' })
  }
}

/**
 * Buka atau unduh PDF hasil generate jsPDF menggunakan Object Blob URL (bukan datauristring mentah).
 * Otomatis membersihkan memori dengan URL.revokeObjectURL setelah 60 detik.
 */
export function deliverGeneratedPdfBlob(
  doc: jsPDF,
  options?: { downloadFileName?: string; targetWindow?: Window | null },
): void {
  const rawBlob = doc.output('blob')
  const pdfBlob = new Blob([rawBlob], { type: 'application/pdf' })
  const blobUrl = URL.createObjectURL(pdfBlob)

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl)
  }, BLOB_REVOKE_DELAY_MS)

  if (options?.downloadFileName) {
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = options.downloadFileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    return
  }

  const win = options?.targetWindow ?? window.open('', '_blank')
  if (win) {
    win.opener = null
    win.location.href = blobUrl
  } else {
    const a = document.createElement('a')
    a.href = blobUrl
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }
}

function isSupabaseStorageUrl(url: URL): boolean {
  const configuredUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const isConfiguredHost = configuredUrl
    ? (() => {
        try {
          return new URL(configuredUrl).host === url.host
        } catch {
          return false
        }
      })()
    : false
  const isSupabaseDomain = url.host.endsWith('.supabase.co') || url.host.endsWith('.supabase.in')
  return (isConfiguredHost || isSupabaseDomain) && url.pathname.includes('/storage/v1/object/')
}

function parseStorageInput(
  defaultBucket: string,
  filePathOrUrl: string,
):
  | { kind: 'external'; url: string }
  | { kind: 'storage'; bucket: string; path: string }
  | { kind: 'invalid'; reason: string } {
  const trimmed = filePathOrUrl.trim()
  if (!trimmed) {
    return { kind: 'invalid', reason: 'Path atau URL dokumen kosong.' }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL
    try {
      parsed = new URL(trimmed)
    } catch {
      return { kind: 'invalid', reason: 'Format tautan dokumen tidak valid.' }
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { kind: 'invalid', reason: 'Protokol tautan tidak diizinkan.' }
    }

    // Jika bukan URL Supabase Storage -> tautan eksternal biasa (misal Google Drive)
    if (!isSupabaseStorageUrl(parsed)) {
      return { kind: 'external', url: parsed.toString() }
    }

    // Ekstrak bucket & path relatif dari URL Supabase Storage:
    // /storage/v1/object/(public|authenticated|sign)/<bucket>/<relative-path>
    const match = parsed.pathname.match(
      /\/storage\/v1\/object\/(?:public|authenticated|sign)\/([^/]+)\/(.+)$/,
    )
    if (match) {
      const extractedBucket = decodeURIComponent(match[1])
      const extractedPath = decodeURIComponent(match[2]).replace(/^\/+/, '')
      return { kind: 'storage', bucket: extractedBucket, path: extractedPath }
    }

    // Fallback pola /<bucket>/<path>
    const marker = `/${defaultBucket}/`
    const idx = parsed.pathname.indexOf(marker)
    if (idx >= 0) {
      const extractedPath = decodeURIComponent(parsed.pathname.slice(idx + marker.length)).replace(
        /^\/+/,
        '',
      )
      return { kind: 'storage', bucket: defaultBucket, path: extractedPath }
    }

    return { kind: 'invalid', reason: 'Path dokumen pada URL Supabase Storage tidak dikenali.' }
  }

  // Blokir skema berbahaya (javascript:, data:, vbscript:, dll.)
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return { kind: 'invalid', reason: 'Skema tautan dokumen tidak diizinkan.' }
  }

  const cleanPath = trimmed.split('?')[0].replace(/^\/+/, '')
  return { kind: 'storage', bucket: defaultBucket, path: cleanPath }
}

/**
 * Fungsi A: Buka atau unduh PDF dari Supabase Storage privat menggunakan Authenticated Blob Delivery
 * (`supabase.storage.from(bucket).download(path)` — membawa JWT user aktif & patuh RLS, TANPA createSignedUrl).
 * - Tautan eksternal non-Supabase langsung dibuka aman di tab baru.
 * - URL di tab browser hanya berupa `blob:https://anggota.himki.id/...` yang mati di Incognito / tanpa sesi.
 * - Memori Blob URL otomatis dibersihkan dengan URL.revokeObjectURL setelah 60 detik.
 */
export async function openAuthenticatedStoragePdf(
  bucket: string,
  filePathOrUrl: string,
  downloadFileName?: string,
  fallbackBuckets: string[] = [],
): Promise<void> {
  const parsed = parseStorageInput(bucket, filePathOrUrl)
  if (parsed.kind === 'invalid') {
    throw new Error(parsed.reason)
  }

  if (parsed.kind === 'external') {
    window.open(parsed.url, '_blank', 'noopener,noreferrer')
    return
  }

  // Buka tab kosong secara sinkron sebelum await agar tidak diblokir popup blocker browser
  const previewWin = downloadFileName ? null : window.open('', '_blank')

  const bucketsToTry = Array.from(new Set([parsed.bucket, ...fallbackBuckets].filter(Boolean)))
  let downloadedBlob: Blob | null = null
  let lastErrorMsg = 'Dokumen tidak ditemukan atau akses ditolak.'

  for (const targetBucket of bucketsToTry) {
    const { data, error } = await supabase.storage.from(targetBucket).download(parsed.path)
    if (!error && data) {
      downloadedBlob = data
      break
    }
    if (error?.message) lastErrorMsg = error.message
  }

  if (!downloadedBlob) {
    previewWin?.close()
    throw new Error(lastErrorMsg)
  }

  const pdfBlob = new Blob([downloadedBlob], { type: 'application/pdf' })
  const blobUrl = URL.createObjectURL(pdfBlob)

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl)
  }, BLOB_REVOKE_DELAY_MS)

  if (downloadFileName) {
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = downloadFileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    return
  }

  if (previewWin) {
    previewWin.opener = null
    previewWin.location.href = blobUrl
  } else {
    const a = document.createElement('a')
    a.href = blobUrl
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }
}

/**
 * Generator terpadu KTA / Sertifikat Keanggotaan Digital PDF (A5 Landscape):
 * - Merender kartu KTA menjadi raster 300 DPI (scale 2.5 -> 2500x1768px) agar teks & nomor KTA tidak dapat diedit
 * - Menerapkan enkripsi PDF ownerPassword acak + userPermissions ['print', 'copy']
 * - Menghitung sidik jari SHA-256 (HMK-DOC-XXXXXXXXXXXX) & menyematkan stempel verifikasi bersama QR Code
 * - Mengirimkan output melalui Authenticated Blob URL (download / preview)
 */
export async function generateProtectedKtaPdf({
  element,
  width,
  height,
  memberId,
  nomorAnggota,
  namaPerusahaan,
  dpdName,
  mode = 'download',
}: ProtectedKtaPdfOptions): Promise<{ filename: string; fingerprint: string }> {
  const previewWin = mode === 'preview' ? window.open('', '_blank') : null

  try {
    const [{ default: html2canvas }, pdf] = await Promise.all([
      import('html2canvas'),
      createProtectedJsPdf({ orientation: 'landscape', unit: 'mm', format: 'a5' }),
    ])

    // 1000x707 * 2.5 = 2500x1768px pada kertas A5 Landscape (210x148mm) ≈ 302 DPI
    const canvas = await html2canvas(element, {
      scale: 2.5,
      width,
      height,
      backgroundColor: '#F9F6F0',
      useCORS: true,
      logging: false,
    })

    const imgData = canvas.toDataURL('image/png')
    const pageW = pdf.internal.pageSize.getWidth()
    const pageH = pdf.internal.pageSize.getHeight()

    const { fingerprint } = await applyPdfProtectionAndFingerprint(pdf, {
      title: `KTA Digital HIMKI - ${namaPerusahaan}`,
      scope: dpdName || 'HIMKI Nasional',
      dataSignature: `${memberId}|${nomorAnggota}|${namaPerusahaan}|${dpdName}`,
    })

    pdf.addImage(imgData, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST')

    // Stempel sidik jari dokumen resmi di tepi bawah-kanan KTA (berpasangan dengan QR /verify/:id)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(5.5)
    pdf.setTextColor(100, 116, 139)
    pdf.text(
      `ID Dokumen: ${fingerprint}  |  Verifikasi: anggota.himki.id/verify/${memberId}`,
      pageW - 6,
      pageH - 2.6,
      { align: 'right' },
    )

    const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim()
    const filename = `KTA-${safe(nomorAnggota)}-${safe(namaPerusahaan)}.pdf`

    deliverGeneratedPdfBlob(pdf, {
      downloadFileName: mode === 'download' ? filename : undefined,
      targetWindow: previewWin,
    })

    // Bersihkan memori kanvas
    canvas.width = 0
    canvas.height = 0

    return { filename, fingerprint }
  } catch (err) {
    previewWin?.close()
    throw err
  }
}
