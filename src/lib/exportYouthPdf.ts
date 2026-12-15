import { normalizeInstagramHandle, normalizeYouthKategori } from '../types/youth'
import type { YouthMember } from '../types/youth'
import {
  applyPdfProtectionAndFingerprint,
  createProtectedJsPdf,
  deliverGeneratedPdfBlob,
} from '../utils/securePdfManager'

export type YouthPdfExportMode = 'combined' | 'grouped_per_dpd'

export interface ExportYouthPdfOptions {
  rows: YouthMember[]
  dpdName: (id: string | null) => string
  scopeDpdName?: string | null
  activeKategori?: string | null
  activeSearch?: string | null
  mode?: YouthPdfExportMode
}

interface ColumnDef {
  header: string
  width: number
  align?: 'left' | 'center' | 'right'
}

// A4 Portrait: 210mm x 297mm, margin kiri & kanan 12mm => lebar konten 186mm
const PAGE_W = 210
const PAGE_H = 297
const MARGIN_X = 12
const TABLE_W = PAGE_W - MARGIN_X * 2 // 186mm
const TOP_MARGIN_CONT = 14
const FOOTER_RESERVE = 16.5
const CONTENT_BOTTOM_Y = PAGE_H - FOOTER_RESERVE

// Kolom Opsi A: Tabel Gabungan Nasional (total 186mm)
const COMBINED_COLUMNS: readonly ColumnDef[] = [
  { header: 'No', width: 9, align: 'center' },
  { header: 'Nama Lengkap', width: 30 },
  { header: 'Perusahaan / Usaha', width: 29 },
  { header: 'DPD Wilayah', width: 24 },
  { header: 'Kategori Peran', width: 27 },
  { header: 'Kontak (WA / IG)', width: 31 },
  { header: 'Keterangan / Afiliasi', width: 36 },
]

// Kolom Opsi B: Tabel Terpisah per DPD (kolom DPD ditampilkan sebagai judul sub-bagian, total 186mm)
const GROUPED_COLUMNS: readonly ColumnDef[] = [
  { header: 'No', width: 9, align: 'center' },
  { header: 'Nama Lengkap', width: 35 },
  { header: 'Perusahaan / Usaha', width: 34 },
  { header: 'Kategori Peran', width: 30 },
  { header: 'Kontak (WA / IG)', width: 34 },
  { header: 'Keterangan / Afiliasi', width: 44 },
]

// Kolom Tabel Ringkasan Rekapitulasi per DPD pada halaman terakhir (total 186mm)
const RECAP_COLUMNS: readonly ColumnDef[] = [
  { header: 'No', width: 12, align: 'center' },
  { header: 'Wilayah DPD', width: 88 },
  { header: 'Pengusaha / Owner', width: 30, align: 'center' },
  { header: 'Penerus & Lainnya', width: 30, align: 'center' },
  { header: 'Jumlah', width: 13, align: 'center' },
  { header: 'Porsi', width: 13, align: 'center' },
]

// Palet warna resmi HIMKI
const COLOR_HEADER_GREEN: [number, number, number] = [6, 78, 59] // #064E3B
const COLOR_TEAL_ACCENT: [number, number, number] = [13, 110, 98] // #0D6E62
const COLOR_SOFT_GREEN_BG: [number, number, number] = [235, 245, 241] // #EBF5F1
const COLOR_TRACK_BG: [number, number, number] = [238, 244, 241] // #EEF4F1
const COLOR_CHART_CARD_BG: [number, number, number] = [251, 253, 252] // #FBFDFC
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

    const contentH = 320
    const contentW = Math.max(1, Math.round(contentH * (img.naturalWidth / img.naturalHeight)))
    const pad = Math.round(Math.max(contentW, contentH) * 0.04)

    const canvas = document.createElement('canvas')
    canvas.width = contentW + pad * 2
    canvas.height = contentH + pad * 2

    const ctx = canvas.getContext('2d')
    if (!ctx) return null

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

interface DpdGroupSummary {
  label: string
  members: YouthMember[]
  ownerCount: number
  otherCount: number
}

export async function exportYouthToPdf({
  rows,
  dpdName,
  scopeDpdName,
  mode = 'combined',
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
    scope: `${scopeText} (${mode === 'grouped_per_dpd' ? 'Terpisah per DPD' : 'Gabungan Nasional'})`,
    dataSignature: `${mode}|${sortedRows.length}|${dataSignature}`,
  })

  // =========================================================================
  // HELPER HALAMAN BARU & TABEL VECTOR
  // =========================================================================
  const TABLE_HEADER_H = 8.2
  const CELL_PAD_X = 1.8
  const CELL_PAD_Y = 2.0
  const LINE_HEIGHT = 3.35

  const startNewPage = (): number => {
    doc.addPage()
    doc.setFillColor(...COLOR_HEADER_GREEN)
    doc.rect(MARGIN_X, 9.5, TABLE_W * 0.72, 1.0, 'F')
    doc.setFillColor(...COLOR_GOLD)
    doc.rect(MARGIN_X + TABLE_W * 0.72, 9.5, TABLE_W * 0.28, 1.0, 'F')
    return TOP_MARGIN_CONT
  }

  const drawTableHeader = (y: number, cols: readonly ColumnDef[]): number => {
    doc.setFillColor(...COLOR_HEADER_GREEN)
    doc.rect(MARGIN_X, y, TABLE_W, TABLE_HEADER_H, 'F')

    // Aksen garis emas tipis di bawah header tabel
    doc.setFillColor(...COLOR_GOLD)
    doc.rect(MARGIN_X, y + TABLE_HEADER_H - 0.55, TABLE_W, 0.55, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(255, 255, 255)

    let colX = MARGIN_X
    for (const col of cols) {
      if (col.align === 'center') {
        doc.text(col.header, colX + col.width / 2, y + 5.1, { align: 'center' })
      } else if (col.align === 'right') {
        doc.text(col.header, colX + col.width - CELL_PAD_X, y + 5.1, { align: 'right' })
      } else {
        doc.text(col.header, colX + CELL_PAD_X, y + 5.1)
      }
      colX += col.width
    }

    return y + TABLE_HEADER_H
  }

  const drawDataRow = (
    y: number,
    cols: readonly ColumnDef[],
    cellValues: string[],
    rowIdx: number,
    boldColIdx: number,
    mutedColIndices: readonly number[],
    onPageBreak: () => number,
  ): number => {
    doc.setFontSize(7.3)
    const wrappedCells: string[][] = cellValues.map((text, colIdx) => {
      const col = cols[colIdx]
      const maxW = Math.max(4, col.width - CELL_PAD_X * 2)
      doc.setFont('helvetica', colIdx === boldColIdx ? 'bold' : 'normal')
      const rawLines = text.split('\n')
      const out: string[] = []
      for (const part of rawLines) {
        const split = doc.splitTextToSize(part || ' ', maxW) as string[]
        out.push(...split)
      }
      return out.length > 0 ? out : ['-']
    })

    const maxLines = Math.max(...wrappedCells.map((lines) => lines.length))
    const maxAllowedH = CONTENT_BOTTOM_Y - (TOP_MARGIN_CONT + TABLE_HEADER_H + 6)
    const rowHeight = Math.min(maxAllowedH, Math.max(6.8, maxLines * LINE_HEIGHT + CELL_PAD_Y * 2))

    let nextY = y
    if (nextY + rowHeight > CONTENT_BOTTOM_Y) {
      nextY = onPageBreak()
    }

    // Zebra striping lembut
    if (rowIdx % 2 === 1) {
      doc.setFillColor(...COLOR_ZEBRA)
      doc.rect(MARGIN_X, nextY, TABLE_W, rowHeight, 'F')
    }

    // Garis border baris & pemisah kolom halus
    doc.setDrawColor(...COLOR_BORDER)
    doc.setLineWidth(0.2)
    doc.rect(MARGIN_X, nextY, TABLE_W, rowHeight, 'S')

    let colX = MARGIN_X
    for (let colIdx = 0; colIdx < cols.length; colIdx++) {
      const col = cols[colIdx]
      if (colIdx > 0) {
        doc.setDrawColor(...COLOR_BORDER)
        doc.setLineWidth(0.15)
        doc.line(colX, nextY, colX, nextY + rowHeight)
      }

      const lines = wrappedCells[colIdx]
      doc.setFontSize(7.3)
      if (colIdx === boldColIdx) {
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(...COLOR_TEXT_DARK)
      } else if (mutedColIndices.includes(colIdx)) {
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(...COLOR_TEXT_MUTED)
      } else {
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(...COLOR_TEXT_DARK)
      }

      const textY = nextY + CELL_PAD_Y + 2.4
      if (col.align === 'center') {
        doc.text(lines, colX + col.width / 2, textY, {
          align: 'center',
          lineHeightFactor: 1.28,
        })
      } else if (col.align === 'right') {
        doc.text(lines, colX + col.width - CELL_PAD_X, textY, {
          align: 'right',
          lineHeightFactor: 1.28,
        })
      } else {
        doc.text(lines, colX + CELL_PAD_X, textY, {
          lineHeightFactor: 1.28,
        })
      }

      colX += col.width
    }

    return nextY + rowHeight
  }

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

  if (loadedLogo) {
    const logoY = headerTopY + (headerContentH - drawHeight) / 2
    try {
      doc.addImage(loadedLogo.dataUrl, 'PNG', MARGIN_X, logoY, drawWidth, drawHeight)
    } catch {
      /* Abaikan jika format logo tidak didukung */
    }
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.4)
  doc.setTextColor(...COLOR_TEAL_ACCENT)
  doc.text(orgLines, textStartX, headerTopY + textTopOffset + 3.0)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14.5)
  doc.setTextColor(...COLOR_HEADER_GREEN)
  doc.text('DIREKTORI ANGGOTA YOUTH HIMKI', textStartX, headerTopY + textTopOffset + titleOffsetY)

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
  // 2. RENDER KONTEN SESUAI MODE (OPSI A: GABUNGAN VS OPSI B: TERPISAH PER DPD)
  // =========================================================================
  if (mode === 'combined') {
    cursorY = drawTableHeader(cursorY, COMBINED_COLUMNS)

    for (let i = 0; i < sortedRows.length; i++) {
      const item = sortedRows[i]
      const kategoriLabel =
        sanitizePdfText(item.kategori_peran) || normalizeYouthKategori(item.kategori_peran)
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

      cursorY = drawDataRow(
        cursorY,
        COMBINED_COLUMNS,
        cellValues,
        i,
        1,
        [0, 6],
        () => drawTableHeader(startNewPage(), COMBINED_COLUMNS),
      )
    }
  } else {
    // Kelompokkan anggota per DPD (urutan DPD sudah A -> Z dari sortedRows)
    const groupMap = new Map<string, DpdGroupSummary>()
    for (const item of sortedRows) {
      const rawLabel = sanitizePdfText(dpdName(item.dpd_id)) || 'Tanpa Wilayah DPD'
      const key = rawLabel === '-' ? 'Tanpa Wilayah DPD' : rawLabel
      const existing = groupMap.get(key)
      const cat = normalizeYouthKategori(item.kategori_peran)
      const isOwner = cat === 'Pengusaha / Owner' || cat === 'Pengusaha / Studio'
      if (existing) {
        existing.members.push(item)
        if (isOwner) existing.ownerCount++
        else existing.otherCount++
      } else {
        groupMap.set(key, {
          label: key,
          members: [item],
          ownerCount: isOwner ? 1 : 0,
          otherCount: isOwner ? 0 : 1,
        })
      }
    }

    const dpdGroups = Array.from(groupMap.values())
    const GROUP_BANNER_H = 7.8

    const drawDpdSectionBanner = (
      y: number,
      title: string,
      memberCount: number,
      rightNote: string,
      isContinuation = false,
    ): number => {
      doc.setFillColor(...COLOR_SOFT_GREEN_BG)
      doc.rect(MARGIN_X, y, TABLE_W, GROUP_BANNER_H, 'F')

      // Strip aksen vertikal hijau tua di sisi kiri banner
      doc.setFillColor(...COLOR_HEADER_GREEN)
      doc.rect(MARGIN_X, y, 2.4, GROUP_BANNER_H, 'F')

      // Garis tepi halus
      doc.setDrawColor(...COLOR_BORDER)
      doc.setLineWidth(0.2)
      doc.rect(MARGIN_X, y, TABLE_W, GROUP_BANNER_H, 'S')

      const bannerTitle = isContinuation
        ? `${title.toUpperCase()} (LANJUTAN)`
        : `${title.toUpperCase()} (${memberCount} Anggota)`

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.4)
      doc.setTextColor(...COLOR_HEADER_GREEN)
      doc.text(bannerTitle, MARGIN_X + 4.8, y + 5.1)

      if (rightNote) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.2)
        doc.setTextColor(...COLOR_TEXT_MUTED)
        doc.text(rightNote, MARGIN_X + TABLE_W - 2.6, y + 5.0, { align: 'right' })
      }

      return y + GROUP_BANNER_H + 1.0
    }

    for (let gIdx = 0; gIdx < dpdGroups.length; gIdx++) {
      const group = dpdGroups[gIdx]
      const sectionNote = `Wilayah ${gIdx + 1} dari ${dpdGroups.length}`

      // Pastikan judul DPD + header tabel + minimal 1 baris data tidak terpisah ke halaman berbeda
      const minSectionNeeded = GROUP_BANNER_H + 1.0 + TABLE_HEADER_H + 9.0
      if (cursorY + minSectionNeeded > CONTENT_BOTTOM_Y) {
        cursorY = startNewPage()
      }

      cursorY = drawDpdSectionBanner(cursorY, group.label, group.members.length, sectionNote, false)
      cursorY = drawTableHeader(cursorY, GROUPED_COLUMNS)

      for (let mIdx = 0; mIdx < group.members.length; mIdx++) {
        const item = group.members[mIdx]
        const kategoriLabel =
          sanitizePdfText(item.kategori_peran) || normalizeYouthKategori(item.kategori_peran)
        const usahaLabel = sanitizePdfText(item.nama_usaha) || '-'
        const ketLabel = sanitizePdfText(item.keterangan) || '-'

        // Nomor urut selalu dimulai kembali dari angka 1 untuk setiap DPD
        const cellValues = [
          String(mIdx + 1),
          sanitizePdfText(item.nama_lengkap) || '-',
          usahaLabel,
          kategoriLabel,
          formatContactCell(item),
          ketLabel,
        ]

        cursorY = drawDataRow(
          cursorY,
          GROUPED_COLUMNS,
          cellValues,
          mIdx,
          1,
          [0, 5],
          () => {
            let nextY = startNewPage()
            nextY = drawDpdSectionBanner(nextY, group.label, group.members.length, sectionNote, true)
            return drawTableHeader(nextY, GROUPED_COLUMNS)
          },
        )
      }

      // Jarak antar sub-bagian DPD
      if (gIdx < dpdGroups.length - 1) {
        cursorY += 5.5
      }
    }

    // =========================================================================
    // 3. HALAMAN TERAKHIR: REKAPITULASI DISTRIBUSI + BAGAN BATANG VEKTOR + TABEL RINGKASAN
    // =========================================================================
    cursorY = startNewPage()

    // Judul Halaman Rekapitulasi
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.0)
    doc.setTextColor(...COLOR_TEAL_ACCENT)
    doc.text('RINGKASAN STATISTIK SEBARAN WILAYAH', MARGIN_X, cursorY + 2.6)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13.0)
    doc.setTextColor(...COLOR_HEADER_GREEN)
    doc.text('REKAPITULASI DISTRIBUSI ANGGOTA YOUTH HIMKI PER DPD', MARGIN_X, cursorY + 8.0)

    const totalAll = sortedRows.length
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.2)
    doc.setTextColor(...COLOR_TEXT_MUTED)
    doc.text(
      `${scopeText}  •  Total ${totalAll.toLocaleString('id-ID')} Anggota pada ${dpdGroups.length} Wilayah DPD`,
      MARGIN_X,
      cursorY + 12.6,
    )

    cursorY += 15.0
    doc.setDrawColor(...COLOR_HEADER_GREEN)
    doc.setLineWidth(0.55)
    doc.line(MARGIN_X, cursorY, MARGIN_X + TABLE_W, cursorY)
    doc.setDrawColor(...COLOR_GOLD)
    doc.setLineWidth(0.3)
    doc.line(MARGIN_X, cursorY + 1.0, MARGIN_X + TABLE_W, cursorY + 1.0)
    cursorY += 5.2

    // Urutkan statistik dari DPD terbanyak ke terkecil (tie-break abjad A -> Z)
    const rankedStats = [...dpdGroups].sort(
      (a, b) =>
        b.members.length - a.members.length ||
        a.label.localeCompare(b.label, 'id', { sensitivity: 'base' }),
    )
    const maxCount = Math.max(1, ...rankedStats.map((s) => s.members.length))

    // --- BAGIAN A: BAGAN BATANG HORIZONTAL VEKTOR (jsPDF rect + text) ---
    const rowStep = rankedStats.length > 14 ? 5.8 : rankedStats.length > 10 ? 6.6 : 7.4
    const barH = rankedStats.length > 14 ? 3.8 : 4.6
    const chartHeaderH = 9.0
    const chartAxisH = 7.5
    const chartPadY = 4.0
    const chartBoxH = chartHeaderH + rankedStats.length * rowStep + chartAxisH + chartPadY

    // Jika kotak bagan sangat tinggi, pastikan aman dari batas bawah
    if (cursorY + chartBoxH > CONTENT_BOTTOM_Y) {
      cursorY = startNewPage()
    }

    // Latar & bingkai kartu bagan
    doc.setFillColor(...COLOR_CHART_CARD_BG)
    doc.setDrawColor(...COLOR_BORDER)
    doc.setLineWidth(0.25)
    doc.roundedRect(MARGIN_X, cursorY, TABLE_W, chartBoxH, 2.0, 2.0, 'FD')

    // Judul kecil di dalam kartu bagan
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(...COLOR_HEADER_GREEN)
    doc.text('Bagan Batang Horizontal — Jumlah Anggota Youth per DPD', MARGIN_X + 4.5, cursorY + 5.8)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.0)
    doc.setTextColor(...COLOR_TEXT_MUTED)
    doc.text('Diurutkan dari jumlah anggota terbanyak', MARGIN_X + TABLE_W - 4.5, cursorY + 5.8, {
      align: 'right',
    })

    const labelColW = 54
    const valueColW = 24
    const innerPadX = 4.5
    const barStartX = MARGIN_X + innerPadX + labelColW + 2.5
    const barMaxW = TABLE_W - innerPadX * 2 - labelColW - valueColW - 2.5
    const barsTopY = cursorY + chartHeaderH + 1.5
    const barsBottomY = barsTopY + rankedStats.length * rowStep

    // Garis kisi vertikal halus (0%, 25%, 50%, 75%, 100%)
    const ticks = [0, 0.25, 0.5, 0.75, 1]
    for (const ratio of ticks) {
      const gx = barStartX + barMaxW * ratio
      doc.setDrawColor(232, 238, 236)
      doc.setLineWidth(0.18)
      doc.line(gx, barsTopY - 1.2, gx, barsBottomY)

      const tickVal = Math.round(maxCount * ratio)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.5)
      doc.setTextColor(...COLOR_TEXT_MUTED)
      doc.text(String(tickVal), gx, barsBottomY + 3.8, { align: 'center' })
    }

    // Garis sumbu Y & X
    doc.setDrawColor(196, 210, 205)
    doc.setLineWidth(0.3)
    doc.line(barStartX, barsTopY - 1.2, barStartX, barsBottomY)
    doc.line(barStartX, barsBottomY, barStartX + barMaxW, barsBottomY)

    // Gambar tiap batang horizontal + label nama DPD & angka permanen di ujung batang
    for (let idx = 0; idx < rankedStats.length; idx++) {
      const stat = rankedStats[idx]
      const count = stat.members.length
      const sharePct = totalAll > 0 ? ((count / totalAll) * 100).toFixed(1) : '0.0'
      const rowY = barsTopY + idx * rowStep
      const barY = rowY + (rowStep - barH) / 2
      const barW = Math.max(1.8, (count / maxCount) * barMaxW)

      // Nama DPD di kiri (potong rapi jika terlalu panjang)
      doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal')
      doc.setFontSize(7.4)
      doc.setTextColor(...COLOR_TEXT_DARK)
      const shortLabel = stat.label.replace(/^DPD\s+(HIMKI\s+)?/i, 'DPD ').trim()
      const labelFitted = (doc.splitTextToSize(shortLabel, labelColW) as string[])[0] ?? shortLabel
      doc.text(labelFitted, MARGIN_X + innerPadX + labelColW, barY + barH * 0.74, {
        align: 'right',
      })

      // Track latar batang penuh
      doc.setFillColor(...COLOR_TRACK_BG)
      doc.roundedRect(barStartX, barY, barMaxW, barH, 0.9, 0.9, 'F')

      // Batang nilai proporsional (Hijau Tua untuk peringkat #1, Hijau Teal HIMKI untuk lainnya)
      if (idx === 0) {
        doc.setFillColor(...COLOR_HEADER_GREEN)
      } else {
        doc.setFillColor(...COLOR_TEAL_ACCENT)
      }
      doc.roundedRect(barStartX, barY, barW, barH, 0.9, 0.9, 'F')

      // Aksen ujung emas tipis pada batang tertinggi (#1)
      if (idx === 0 && barW > 4) {
        doc.setFillColor(...COLOR_GOLD)
        doc.rect(barStartX + barW - 1.4, barY, 1.4, barH, 'F')
      }

      // Label angka jumlah permanen + persentase di ujung kanan batang
      const labelX = barStartX + barW + 2.2
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7.6)
      doc.setTextColor(...COLOR_TEXT_DARK)
      const countText = String(count)
      doc.text(countText, labelX, barY + barH * 0.76)

      const countTextW = doc.getTextWidth(countText)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.6)
      doc.setTextColor(...COLOR_TEXT_MUTED)
      doc.text(` (${sharePct}%)`, labelX + countTextW, barY + barH * 0.75)
    }

    cursorY += chartBoxH + 6.0

    // --- BAGIAN B: TABEL RINGKASAN ANGKA PER DPD + TOTAL NASIONAL ---
    const drawRecapTitleAndHeader = (y: number, continuation = false): number => {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.8)
      doc.setTextColor(...COLOR_HEADER_GREEN)
      doc.text(
        continuation
          ? 'Tabel Ringkasan Jumlah Anggota Youth per DPD (Lanjutan)'
          : 'Tabel Ringkasan Jumlah Anggota Youth per DPD',
        MARGIN_X,
        y + 3.2,
      )
      return drawTableHeader(y + 5.2, RECAP_COLUMNS)
    }

    if (cursorY + 5.2 + TABLE_HEADER_H + 14 > CONTENT_BOTTOM_Y) {
      cursorY = startNewPage()
    }
    cursorY = drawRecapTitleAndHeader(cursorY, false)

    let totalOwner = 0
    let totalOther = 0

    for (let idx = 0; idx < rankedStats.length; idx++) {
      const stat = rankedStats[idx]
      const count = stat.members.length
      const sharePct = totalAll > 0 ? `${((count / totalAll) * 100).toFixed(1)}%` : '0.0%'
      totalOwner += stat.ownerCount
      totalOther += stat.otherCount

      const cellValues = [
        String(idx + 1),
        stat.label,
        stat.ownerCount.toLocaleString('id-ID'),
        stat.otherCount.toLocaleString('id-ID'),
        count.toLocaleString('id-ID'),
        sharePct,
      ]

      cursorY = drawDataRow(
        cursorY,
        RECAP_COLUMNS,
        cellValues,
        idx,
        4,
        [0, 5],
        () => drawRecapTitleAndHeader(startNewPage(), true),
      )
    }

    // Baris Total Nasional di bagian paling bawah tabel ringkasan
    const TOTAL_ROW_H = 8.0
    if (cursorY + TOTAL_ROW_H > CONTENT_BOTTOM_Y) {
      cursorY = drawRecapTitleAndHeader(startNewPage(), true)
    }

    doc.setFillColor(...COLOR_SOFT_GREEN_BG)
    doc.rect(MARGIN_X, cursorY, TABLE_W, TOTAL_ROW_H, 'F')
    doc.setDrawColor(...COLOR_HEADER_GREEN)
    doc.setLineWidth(0.45)
    doc.line(MARGIN_X, cursorY, MARGIN_X + TABLE_W, cursorY)
    doc.setLineWidth(0.25)
    doc.rect(MARGIN_X, cursorY, TABLE_W, TOTAL_ROW_H, 'S')

    const totalValues = [
      '',
      scopeDpdName ? `TOTAL (${sanitizePdfText(scopeDpdName).toUpperCase()})` : 'TOTAL NASIONAL',
      totalOwner.toLocaleString('id-ID'),
      totalOther.toLocaleString('id-ID'),
      totalAll.toLocaleString('id-ID'),
      '100.0%',
    ]

    let totalColX = MARGIN_X
    for (let colIdx = 0; colIdx < RECAP_COLUMNS.length; colIdx++) {
      const col = RECAP_COLUMNS[colIdx]
      if (colIdx > 1) {
        doc.setDrawColor(...COLOR_BORDER)
        doc.setLineWidth(0.15)
        doc.line(totalColX, cursorY, totalColX, cursorY + TOTAL_ROW_H)
      }

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7.8)
      doc.setTextColor(...COLOR_HEADER_GREEN)

      const val = totalValues[colIdx]
      if (val) {
        if (col.align === 'center') {
          doc.text(val, totalColX + col.width / 2, cursorY + 5.1, { align: 'center' })
        } else if (col.align === 'right') {
          doc.text(val, totalColX + col.width - CELL_PAD_X, cursorY + 5.1, { align: 'right' })
        } else {
          doc.text(val, totalColX + CELL_PAD_X, cursorY + 5.1)
        }
      }
      totalColX += col.width
    }
  }

  // =========================================================================
  // 4. FOOTER BERSIH SATU BARIS DI SETIAP HALAMAN (TANPA BARIS KEDUA)
  // =========================================================================
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    const footerLineY = PAGE_H - 12.2
    const footerRowY = PAGE_H - 7.8

    // Garis pemisah footer tipis
    doc.setDrawColor(...COLOR_BORDER)
    doc.setLineWidth(0.28)
    doc.line(MARGIN_X, footerLineY, MARGIN_X + TABLE_W, footerLineY)
    doc.setDrawColor(...COLOR_GOLD)
    doc.setLineWidth(0.45)
    doc.line(MARGIN_X, footerLineY, MARGIN_X + 24, footerLineY)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.8)
    doc.setTextColor(...COLOR_TEXT_MUTED)
    doc.text(`anggota.himki.id  •  ${fingerprint}`, MARGIN_X, footerRowY)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.1)
    doc.setTextColor(...COLOR_TEXT_MUTED)
    doc.text(
      `${exportTimestamp}  •  Halaman ${p} dari ${totalPages}`,
      MARGIN_X + TABLE_W,
      footerRowY,
      { align: 'right' },
    )
  }

  // =========================================================================
  // 5. UNDUH FILE PDF MELALUI OBJECT BLOB URL DENGAN NAMA DINAMIS
  // =========================================================================
  const dpdSegment = scopeDpdName ? sanitizeFilenameSegment(scopeDpdName) : 'Nasional'
  const modeSegment = mode === 'grouped_per_dpd' ? 'Per_DPD_' : ''
  const filename = `Direktori_Youth_HIMKI_${modeSegment}${dpdSegment}_${formatFileDateStamp(now)}.pdf`
  deliverGeneratedPdfBlob(doc, { downloadFileName: filename })
  return filename
}
