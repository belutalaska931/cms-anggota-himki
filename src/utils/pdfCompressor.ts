export const PDF_SKIP_THRESHOLD_BYTES = 600 * 1024 // 600 KB
export const PDF_MAX_INPUT_BYTES = 15 * 1024 * 1024 // 15 MB

const TARGET_RENDER_SCALE = 1.6 // ~150 DPI agar nomor SK, stempel & tanda tangan tetap tajam
const MAX_CANVAS_DIMENSION_PX = 3200
const JPEG_QUALITY = 0.78

export interface CompressPdfResult {
  file: File
  originalSize: number
  compressedSize: number
  savedPercent: number
  wasCompressed: boolean
  pageCount?: number
}

export interface CompressPdfOptions {
  onProgress?: (currentPage: number, totalPages: number) => void
}

/**
 * Mengompres file PDF secara otomatis di browser (client-side) sebelum diunggah ke Supabase Storage.
 * - Jika ukuran file <= 600 KB: dikembalikan langsung tanpa mengubah kualitas.
 * - Jika ukuran file > 600 KB: setiap halaman dirender pada skala 1.6 (~150 DPI) ke JPEG 0.78 lalu dirakit ulang dengan jsPDF.
 * - Safeguard: jika hasil kompresi tidak lebih kecil dari file asli, file asli dikembalikan.
 */
export async function compressPdfFile(
  file: File,
  options?: CompressPdfOptions,
): Promise<CompressPdfResult> {
  const originalSize = file.size

  if (originalSize <= PDF_SKIP_THRESHOLD_BYTES) {
    return {
      file,
      originalSize,
      compressedSize: originalSize,
      savedPercent: 0,
      wasCompressed: false,
    }
  }

  const [pdfjsLib, workerModule, { jsPDF }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    import('jspdf'),
  ])

  pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default

  const arrayBuffer = await file.arrayBuffer()
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) })
  const pdfDoc = await loadingTask.promise
  const numPages = pdfDoc.numPages

  if (numPages === 0) {
    await loadingTask.destroy()
    return {
      file,
      originalSize,
      compressedSize: originalSize,
      savedPercent: 0,
      wasCompressed: false,
      pageCount: 0,
    }
  }

  let outPdf: InstanceType<typeof jsPDF> | null = null

  try {
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      options?.onProgress?.(pageNum, numPages)
      const page = await pdfDoc.getPage(pageNum)

      // Dimensi fisik halaman asli dalam milimeter (1 pt = 25.4 / 72 mm)
      const baseViewport = page.getViewport({ scale: 1 })
      const pageWidthMm = (baseViewport.width * 25.4) / 72
      const pageHeightMm = (baseViewport.height * 25.4) / 72
      const orientation = pageWidthMm > pageHeightMm ? 'landscape' : 'portrait'

      // Skala keterbacaan tinggi (~150 DPI) dengan batas aman piksel kanvas
      const safeScale = Math.min(
        TARGET_RENDER_SCALE,
        MAX_CANVAS_DIMENSION_PX / Math.max(baseViewport.width, baseViewport.height, 1),
      )
      const viewport = page.getViewport({ scale: safeScale })

      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(viewport.width))
      canvas.height = Math.max(1, Math.round(viewport.height))

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        page.cleanup()
        throw new Error('Browser tidak mendukung HTML5 Canvas untuk kompresi PDF.')
      }

      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
        background: '#FFFFFF',
      }).promise

      const jpegDataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)

      if (!outPdf) {
        outPdf = new jsPDF({
          orientation,
          unit: 'mm',
          format: [pageWidthMm, pageHeightMm],
          compress: true,
        })
      } else {
        outPdf.addPage([pageWidthMm, pageHeightMm], orientation)
      }

      outPdf.addImage(
        jpegDataUrl,
        'JPEG',
        0,
        0,
        pageWidthMm,
        pageHeightMm,
        undefined,
        'FAST',
      )

      // Bersihkan memori kanvas & halaman segera setelah selesai diproses
      canvas.width = 0
      canvas.height = 0
      page.cleanup()
    }
  } finally {
    await loadingTask.destroy()
  }

  if (!outPdf) {
    return {
      file,
      originalSize,
      compressedSize: originalSize,
      savedPercent: 0,
      wasCompressed: false,
      pageCount: numPages,
    }
  }

  const compressedBlob = outPdf.output('blob')

  // Safeguard ukuran: hanya pakai hasil kompresi jika benar-benar lebih kecil dari file asli
  if (compressedBlob.size < originalSize) {
    const compressedFile = new File([compressedBlob], file.name, {
      type: 'application/pdf',
      lastModified: Date.now(),
    })
    const savedPercent = Math.max(
      0,
      Math.round(((originalSize - compressedFile.size) / originalSize) * 100),
    )
    return {
      file: compressedFile,
      originalSize,
      compressedSize: compressedFile.size,
      savedPercent,
      wasCompressed: true,
      pageCount: numPages,
    }
  }

  return {
    file,
    originalSize,
    compressedSize: originalSize,
    savedPercent: 0,
    wasCompressed: false,
    pageCount: numPages,
  }
}

export function formatPdfBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2).replace(/\.?0+$/, '')} MB`
}
