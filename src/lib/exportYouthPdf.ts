import { normalizeInstagramHandle, normalizeYouthKategori } from '../types/youth'
import type { YouthMember } from '../types/youth'
import {
  applyPdfProtectionAndFingerprint,
  createProtectedJsPdf,
  deliverGeneratedPdfBlob,
} from '../utils/securePdfManager'

export interface ExportYouthPdfOptions {
  rows: YouthMember[]
  dpdName: (id: string | null) => string
  scopeDpdName?: string | null
  activeKategori?: string | null
  activeSearch?: string | null
}

interface ColumnDef {
  header: string
  width: number
  align?: 'left' | 'center'
}

// A4 Portrait: 210mm x 297mm, margin kiri & kanan 12mm => lebar tabel 186mm
const PAGE_W = 210
const PAGE_H = 297
const MARGIN_X = 12
const TABLE_W = PAGE_W - MARGIN_X * 2 // 186mm
const TOP_MARGIN_CONT = 14
const FOOTER_RESERVE = 21
const CONTENT_BOTTOM_Y = PAGE_H - FOOTER_RESERVE

const COLUMNS: readonly ColumnDef[] = [
  { header: 'No', width: 9, align: 'center' },
  { header: 'Nama Lengkap', width: 30 },
  { header: 'Perusahaan / Usaha', width: 29 },
  { header: 'DPD Wilayah', width: 24 },
  { header: 'Kategori Peran', width: 27 },
  { header: 'Kontak (WA / IG)', width: 31 },
  { header: 'Keterangan / Afiliasi', width: 36 },
]

// Palet warna resmi HIMKI
const COLOR_HEADER_GREEN: [number, number, number] = [6, 78, 59] // #064E3B
const COLOR_TEAL_ACCENT: [number, number, number] = [13, 110, 98] // #0D6E62
const COLOR_GOLD: [number, number, number] = [212, 163, 56] // #D4A338
const COLOR_TEXT_DARK: [number, number, number] = [15, 23, 42] // #0F172A
const COLOR_TEXT_MUTED: [number, number, number] = [71, 85, 105] // #475569
const COLOR_ZEBRA: [number, number, number] = [244, 248, 246] // #F4F8F6
const COLOR_BORDER: [number, number, number] = [226, 232, 240] // #E2E8F0

/**
 * Bersihkan teks dari karakter di luar WinAnsi/Latin-1 (seperti emoji)
 * agar font standar Helvetica jsPDF tidak menghasilkan karakter rusak.
 */
function sanitizePdfText(raw: string | null | undefined): string {
  if (!raw) return ''
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
    .trim()
}

function formatWibDateTime(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')} WIB`
}

function formatFileDateStamp(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function sanitizeFilenameSegment(label: string): string {
  const cleaned = label
    .trim()
    .replace(/[^a-zA-Z0-9\s-]+/g, '')
    .replace(/[\s-]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return cleaned || 'Nasional'
}

function formatContactCell(y: YouthMember): string {
  const parts: string[] = []
  const wa = sanitizePdfText(y.no_whatsapp)
  if (wa && wa !== '-') {
    parts.push(`WA: ${wa}`)
  }
  const igHandle = normalizeInstagramHandle(y.instagram)
  if (igHandle) {
    parts.push(`IG: @${igHandle}`)
  } else {
    const rawIg = sanitizePdfText(y.instagram)
    if (rawIg && rawIg !== '-') {
      parts.push(`IG: ${rawIg}`)
    }
  }
  return parts.length > 0 ? parts.join('\n') : '-'
}

interface LoadedLogo {
  dataUrl: string
  width: number
  height: number
}

/**
 * Muat /logo-himki.png dan render ulang via <canvas> resolusi tinggi (8-bit PNG standar)
 * dengan padding aman 4% serta mempertahankan rasio aspek asli (naturalWidth / naturalHeight).
 * Ini mencegah bug stride 4-bit indexed PNG di jsPDF yang dapat menggeser/memotong tepi teks "HIMKI".
 */
async function loadLogoCanvasDataUrl(): Promise<LoadedLogo | null> {
  try {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image()
      el.crossOrigin = 'anonymous'
      el.onload = () => {
        if (el.naturalWidth > 0 && el.naturalHeight > 0) resolve(el)
        else resolve(null)
      }
      el.onerror = () => resolve(null)
      el.src = '/logo-himki.png'
    })
    if (!img) return null

    // Render resolusi tinggi (tinggi konten 320px, lebar proporsional naturalWidth / naturalHeight)
    const contentH = 320
    const contentW = Math.max(1, Math.round(contentH * (img.naturalWidth / img.naturalHeight)))
    const pad = Math.round(Math.max(contentW, contentH) * 0.04)

    const canvas = document.createElement('canvas')
    canvas.width = contentW + pad * 2
    canvas.height = contentH + pad * 2

    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Latar putih bersih agar tidak ada artefak alpha/transparency di viewer PDF
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, pad, pad, contentW, contentH)

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    }
  } catch {
    return null
  }
}

export async function exportYouthToPdf({
  rows,
  dpdName,
  scopeDpdName,
}: ExportYouthPdfOptions): Promise<string> {
  const [doc, loadedLogo] = await Promise.all([
    createProtectedJsPdf({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    }),
    loadLogoCanvasDataUrl(),
  ])

  // Multi-level alphabetical sort:
  // 1) Nama DPD Wilayah (A -> Z), baris tanpa DPD diletakkan di akhir
  // 2) Nama Lengkap Anggota (A -> Z) di dalam DPD yang sama
  const sortedRows = [...rows].sort((a, b) => {
    const rawDpdA = dpdName(a.dpd_id).trim()
    const rawDpdB = dpdName(b.dpd_id).trim()
    const dpdKeyA = !rawDpdA || rawDpdA === '-' ? '\uffff' : rawDpdA
    const dpdKeyB = !rawDpdB || rawDpdB === '-' ? '\uffff' : rawDpdB
    const dpdCmp = dpdKeyA.localeCompare(dpdKeyB, 'id', { sensitivity: 'base' })
    if (dpdCmp !== 0) return dpdCmp
    return (a.nama_lengkap ?? '').trim().localeCompare((b.nama_lengkap ?? '').trim(), 'id', {
      sensitivity: 'base',
    })
  })

  const now = new Date()
  const exportTimestamp = formatWibDateTime(now)

  // Sub-judul cakupan wilayah saja (tanpa jumlah total & tanpa baris Tanggal Cetak)
  const scopeText = scopeDpdName
    ? `Cakupan: ${sanitizePdfText(scopeDpdName)}`
    : 'Cakupan: Seluruh Wilayah Nasional'

  // Proteksi metadata & sidik jari SHA-256 (HMK-DOC-XXXXXXXXXXXX)
  const dataSignature = sortedRows
    .map((r) => `${r.id}:${r.nama_lengkap}:${r.dpd_id ?? ''}:${r.kategori_peran ?? ''}`)
    .join('|')
  const { fingerprint } = await applyPdfProtectionAndFingerprint(doc, {
    title: 'Direktori Anggota Youth HIMKI',
    scope: scopeText,
    dataSignature: `${sortedRows.length}|${dataSignature}`,
  })

  // =========================================================================
  // 1. HEADER RESMI HALAMAN PERTAMA
  // =========================================================================
  let cursorY = 12

  // Strip aksen atas tipis (Hijau Tua HIMKI + Emas)
  doc.setFillColor(...COLOR_HEADER_GREEN)
  doc.rect(MARGIN_X, cursorY, TABLE_W * 0.72, 1.8, 'F')
  doc.setFillColor(...COLOR_GOLD)
  doc.rect(MARGIN_X + TABLE_W * 0.72, cursorY, TABLE_W * 0.28, 1.8, 'F')
  cursorY += 5.0

  // Hitung dimensi proporsional logo dari rasio asli kanvas (canvas.width / canvas.height)
  const drawHeight = 14.5
  const drawWidth = loadedLogo ? drawHeight * (loadedLogo.width / loadedLogo.height) : 0
  const logoGap = loadedLogo ? 4 : 0
  const textStartX = MARGIN_X + drawWidth + logoGap
  const headerTextMaxW = TABLE_W - drawWidth - logoGap

  // Hitung metrik blok teks header agar logo dapat disejajarkan tepat di tengah vertikal
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.4)
  const orgLines = doc.splitTextToSize(
    'HIMPUNAN INDUSTRI MEBEL DAN KERAJINAN INDONESIA',
    headerTextMaxW,
  ) as string[]

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.4)
  const subtitleLines = doc.splitTextToSize(scopeText, headerTextMaxW) as string[]

  const orgLineStep = 3.6
  const subLineStep = 3.8
  const orgBlockH = 3.0 + (orgLines.length - 1) * orgLineStep
  const titleOffsetY = orgBlockH + 5.2
  const subtitleOffsetY = titleOffsetY + 5.0
  const textBlockH = subtitleOffsetY + (subtitleLines.length - 1) * subLineStep + 1.2
  const headerContentH = Math.max(textBlockH, loadedLogo ? drawHeight : 0)

  const headerTopY = cursorY
  const textTopOffset = (headerContentH - textBlockH) / 2

  // Gambar logo HIMKI proporsional & sejajar tengah vertikal
  if (loadedLogo) {
    const logoY = headerTopY + (headerContentH - drawHeight) / 2
    try {
      doc.addImage(loadedLogo.dataUrl, 'PNG', MARGIN_X, logoY, drawWidth, drawHeight)
    } catch {
      /* Abaikan jika format logo tidak didukung */
    }
  }

  // Nama Organisasi
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.4)
  doc.setTextColor(...COLOR_TEAL_ACCENT)
  doc.text(orgLines, textStartX, headerTopY + textTopOffset + 3.0)

  // Judul Dokumen
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14.5)
  doc.setTextColor(...COLOR_HEADER_GREEN)
  doc.text('DIREKTORI ANGGOTA YOUTH HIMKI', textStartX, headerTopY + textTopOffset + titleOffsetY)

  // Sub-judul Cakupan Wilayah
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.4)
  doc.setTextColor(...COLOR_TEXT_MUTED)
  doc.text(subtitleLines, textStartX, headerTopY + textTopOffset + subtitleOffsetY)

  cursorY = headerTopY + headerContentH + 3.0

  // Garis pemisah header resmi (Hijau + Emas)
  doc.setDrawColor(...COLOR_HEADER_GREEN)
  doc.setLineWidth(0.6)
  doc.line(MARGIN_X, cursorY, MARGIN_X + TABLE_W, cursorY)
  doc.setDrawColor(...COLOR_GOLD)
  doc.setLineWidth(0.35)
  doc.line(MARGIN_X, cursorY + 1.1, MARGIN_X + TABLE_W, cursorY + 1.1)
  cursorY += 5.2

  // =========================================================================
  // 2. FUNGSI GAMBAR HEADER TABEL BERULANG
  // =========================================================================
  const TABLE_HEADER_H = 8.4
  const CELL_PAD_X = 1.8
  const CELL_PAD_Y = 2.0
  const LINE_HEIGHT = 3.35

  const drawTableHeader = (y: number): number => {
    doc.setFillColor(...COLOR_HEADER_GREEN)
    doc.rect(MARGIN_X, y, TABLE_W, TABLE_HEADER_H, 'F')

    // Aksen garis emas tipis di bawah header tabel
    doc.setFillColor(...COLOR_GOLD)
    doc.rect(MARGIN_X, y + TABLE_HEADER_H - 0.55, TABLE_W, 0.55, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(255, 255, 255)

    let colX = MARGIN_X
    for (const col of COLUMNS) {
      if (col.align === 'center') {
        doc.text(col.header, colX + col.width / 2, y + 5.2, { align: 'center' })
      } else {
        doc.text(col.header, colX + CELL_PAD_X, y + 5.2)
      }
      colX += col.width
    }

    return y + TABLE_HEADER_H
  }

  cursorY = drawTableHeader(cursorY)

  // =========================================================================
  // 3. RENDER BARIS TABEL VECTOR + ZEBRA STRIPING + PAGE BREAK BERSIH
  // =========================================================================
  for (let i = 0; i < sortedRows.length; i++) {
    const item = sortedRows[i]
    const kategoriLabel = sanitizePdfText(item.kategori_peran) || normalizeYouthKategori(item.kategori_peran)
    const usahaLabel = sanitizePdfText(item.nama_usaha) || '-'
    const dpdLabel = sanitizePdfText(dpdName(item.dpd_id)) || '-'
    const ketLabel = sanitizePdfText(item.keterangan) || '-'

    const cellValues = [
      String(i + 1),
      sanitizePdfText(item.nama_lengkap) || '-',
      usahaLabel,
      dpdLabel,
      kategoriLabel,
      formatContactCell(item),
      ketLabel,
    ]

    doc.setFontSize(7.3)
    const wrappedCells: string[][] = cellValues.map((text, colIdx) => {
      const col = COLUMNS[colIdx]
      const maxW = Math.max(4, col.width - CELL_PAD_X * 2)
      doc.setFont('helvetica', colIdx === 1 ? 'bold' : 'normal')
      const rawLines = text.split('\n')
      const out: string[] = []
      for (const part of rawLines) {
        const split = doc.splitTextToSize(part || ' ', maxW) as string[]
        out.push(...split)
      }
      return out.length > 0 ? out : ['-']
    })

    const maxLines = Math.max(...wrappedCells.map((lines) => lines.length))
    // Pastikan baris tidak pernah melebihi ruang tinggi 1 halaman
    const maxAllowedH = CONTENT_BOTTOM_Y - (TOP_MARGIN_CONT + TABLE_HEADER_H)
    const rowHeight = Math.min(maxAllowedH, Math.max(6.8, maxLines * LINE_HEIGHT + CELL_PAD_Y * 2))

    // Cek page-break sebelum menggambar baris agar tidak terpotong di tengah baris
    if (cursorY + rowHeight > CONTENT_BOTTOM_Y) {
      doc.addPage()
      // Strip aksen tipis di halaman lanjutan
      doc.setFillColor(...COLOR_HEADER_GREEN)
      doc.rect(MARGIN_X, 9.5, TABLE_W * 0.72, 1.0, 'F')
      doc.setFillColor(...COLOR_GOLD)
      doc.rect(MARGIN_X + TABLE_W * 0.72, 9.5, TABLE_W * 0.28, 1.0, 'F')
      cursorY = drawTableHeader(TOP_MARGIN_CONT)
    }

    // Zebra striping lembut
    if (i % 2 === 1) {
      doc.setFillColor(...COLOR_ZEBRA)
      doc.rect(MARGIN_X, cursorY, TABLE_W, rowHeight, 'F')
    }

    // Garis border baris & pemisah kolom halus
    doc.setDrawColor(...COLOR_BORDER)
    doc.setLineWidth(0.2)
    doc.rect(MARGIN_X, cursorY, TABLE_W, rowHeight, 'S')

    let colX = MARGIN_X
    for (let colIdx = 0; colIdx < COLUMNS.length; colIdx++) {
      const col = COLUMNS[colIdx]
      if (colIdx > 0) {
        doc.setDrawColor(...COLOR_BORDER)
        doc.setLineWidth(0.15)
        doc.line(colX, cursorY, colX, cursorY + rowHeight)
      }

      const lines = wrappedCells[colIdx]
      doc.setFontSize(7.3)
      if (colIdx === 1) {
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(...COLOR_TEXT_DARK)
      } else if (colIdx === 0 || colIdx === 6) {
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(...COLOR_TEXT_MUTED)
      } else {
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(...COLOR_TEXT_DARK)
      }

      const textY = cursorY + CELL_PAD_Y + 2.4
      if (col.align === 'center') {
        doc.text(lines, colX + col.width / 2, textY, {
          align: 'center',
          lineHeightFactor: 1.28,
        })
      } else {
        doc.text(lines, colX + CELL_PAD_X, textY, {
          lineHeightFactor: 1.28,
        })
      }

      colX += col.width
    }

    cursorY += rowHeight
  }

  // =========================================================================
  // 4. FOOTER OTOMATIS DI SETIAP HALAMAN (ID Dokumen SHA-256 + WIB + Halaman X dari Y)
  // =========================================================================
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    const footerLineY = PAGE_H - 15.8
    const footerRow1Y = PAGE_H - 11.4
    const footerRow2Y = PAGE_H - 7.5

    // Garis pemisah footer
    doc.setDrawColor(...COLOR_BORDER)
    doc.setLineWidth(0.3)
    doc.line(MARGIN_X, footerLineY, MARGIN_X + TABLE_W, footerLineY)
    doc.setDrawColor(...COLOR_GOLD)
    doc.setLineWidth(0.5)
    doc.line(MARGIN_X, footerLineY, MARGIN_X + 24, footerLineY)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.0)
    doc.setTextColor(...COLOR_TEXT_MUTED)
    doc.text(
      'Data diekspor secara resmi dari Portal Keanggotaan HIMKI (anggota.himki.id)',
      MARGIN_X,
      footerRow1Y,
    )

    doc.setFont('helvetica', 'bold')
    doc.text(
      `${exportTimestamp}  •  Halaman ${p} dari ${totalPages}`,
      MARGIN_X + TABLE_W,
      footerRow1Y,
      { align: 'right' },
    )

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.7)
    doc.setTextColor(...COLOR_TEAL_ACCENT)
    doc.text(`ID Dokumen: ${fingerprint}`, MARGIN_X, footerRow2Y)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.6)
    doc.setTextColor(...COLOR_TEXT_MUTED)
    doc.text('Dokumen Resmi Terproteksi DPP HIMKI', MARGIN_X + TABLE_W, footerRow2Y, {
      align: 'right',
    })
  }

  // =========================================================================
  // 5. UNDUH FILE PDF MELALUI OBJECT BLOB URL DENGAN NAMA DINAMIS
  // =========================================================================
  const dpdSegment = scopeDpdName ? sanitizeFilenameSegment(scopeDpdName) : 'Nasional'
  const filename = `Direktori_Youth_HIMKI_${dpdSegment}_${formatFileDateStamp(now)}.pdf`
  deliverGeneratedPdfBlob(doc, { downloadFileName: filename })
  return filename
}
