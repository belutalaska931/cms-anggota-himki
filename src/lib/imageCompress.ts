export interface CompressedLogoResult {
  file: File
  originalSize: number
  compressedSize: number
  width: number
  height: number
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Gagal membaca file gambar.'))
    }
    img.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), mime, quality))
}

/**
 * Mengompres logo perusahaan di sisi browser menggunakan HTML5 Canvas
 * (maks dimensi 400x400px, kualitas 0.85, output WebP / JPEG).
 */
export async function compressLogoImage(
  file: File,
  maxDimension = 400,
  quality = 0.85,
): Promise<CompressedLogoResult> {
  const img = await loadImage(file)
  const srcW = img.naturalWidth || img.width
  const srcH = img.naturalHeight || img.height

  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH))
  const width = Math.max(1, Math.round(srcW * scale))
  const height = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas tidak didukung oleh browser ini.')

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)

  // Utamakan WebP (hemat ukuran & mendukung transparansi), fallback ke JPEG
  let mime = 'image/webp'
  let ext = 'webp'
  let blob = await canvasToBlob(canvas, mime, quality)

  if (!blob || blob.type !== 'image/webp') {
    mime = 'image/jpeg'
    ext = 'jpg'
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    blob = await canvasToBlob(canvas, mime, quality)
  }

  if (!blob) throw new Error('Gagal mengompres gambar logo.')

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'logo'
  const compressedFile = new File([blob], `${baseName}.${ext}`, { type: mime })

  return {
    file: compressedFile,
    originalSize: file.size,
    compressedSize: compressedFile.size,
    width,
    height,
  }
}

/**
 * Mengompres foto profil menjadi kotak 256x256px (center-crop, kualitas 0.85, output WebP/JPEG < 40 KB).
 */
export async function compressAvatarImage(
  file: File,
  size = 256,
  quality = 0.85,
): Promise<CompressedLogoResult> {
  const img = await loadImage(file)
  const srcW = img.naturalWidth || img.width
  const srcH = img.naturalHeight || img.height
  const side = Math.min(srcW, srcH)
  const sx = Math.floor((srcW - side) / 2)
  const sy = Math.floor((srcH - side) / 2)

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas tidak didukung oleh browser ini.')

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)

  let mime = 'image/webp'
  let ext = 'webp'
  let blob = await canvasToBlob(canvas, mime, quality)

  if (!blob || blob.type !== 'image/webp') {
    mime = 'image/jpeg'
    ext = 'jpg'
    blob = await canvasToBlob(canvas, mime, quality)
  }
  if (!blob) throw new Error('Gagal mengompres foto profil.')

  const compressedFile = new File([blob], `avatar.${ext}`, { type: mime })
  return {
    file: compressedFile,
    originalSize: file.size,
    compressedSize: compressedFile.size,
    width: size,
    height: size,
  }
}

/**
 * Mengompres foto produk / scan gambar dokumen di sisi browser
 * (max-width: 1000px, JPEG quality 0.8).
 */
export async function compressProductPhoto(
  file: File,
  maxWidth = 1000,
  quality = 0.8,
): Promise<CompressedLogoResult> {
  const img = await loadImage(file)
  const srcW = img.naturalWidth || img.width
  const srcH = img.naturalHeight || img.height
  const scale = Math.min(1, maxWidth / Math.max(1, srcW))
  const width = Math.max(1, Math.round(srcW * scale))
  const height = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas tidak didukung oleh browser ini.')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)

  const blob = await canvasToBlob(canvas, 'image/jpeg', quality)
  if (!blob) throw new Error('Gagal mengompres gambar.')

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo'
  const compressedFile = new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' })
  return {
    file: compressedFile,
    originalSize: file.size,
    compressedSize: compressedFile.size,
    width,
    height,
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
