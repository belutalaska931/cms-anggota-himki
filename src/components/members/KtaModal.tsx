import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import Modal from '../Modal'
import KtaCard, { KTA_HEIGHT, KTA_WIDTH } from './KtaCard'
import { useToast } from '../../context/ToastContext'
import { formatCompanyName } from '../../lib/formatCompany'
import { resolveKtaDates } from '../../lib/kta'
import type { Anggota } from '../../types/anggota'

interface Props {
  member: Anggota
  dpdName: string
  onClose: () => void
}

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => resolve()
    img.src = src
  })
}

export default function KtaModal({ member, dpdName, onClose }: Props) {
  const toast = useToast()
  const containerRef = useRef<HTMLDivElement>(null)
  const captureRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.6)
  const [busy, setBusy] = useState(false)

  const { issued, expires, usedFallback } = useMemo(
    () => resolveKtaDates(member.tanggal_terbit_kta, member.berlaku_sampai, member.created_at),
    [member],
  )
  const displayName = formatCompanyName(member.nama_perusahaan, member.badan_usaha)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setScale(Math.min(1, el.clientWidth / KTA_WIDTH))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const cardProps = {
    memberId: member.id,
    nomorAnggota: member.nomor_anggota,
    namaPerusahaan: displayName,
    pimpinan: member.nama_pic,
    alamat: member.alamat_lengkap,
    dpdName,
    issued,
    expires,
  }

  const download = async () => {
    if (!captureRef.current) return
    setBusy(true)
    try {
      await preloadImage('/kta-bg.jpg')
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      const canvas = await html2canvas(captureRef.current, {
        scale: 2, // 1000x707 -> 2000x1414px tajam untuk cetak A5 Landscape
        width: KTA_WIDTH,
        height: KTA_HEIGHT,
        backgroundColor: '#F9F6F0',
        useCORS: true,
        logging: false,
      })
      const img = canvas.toDataURL('image/png')
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' })
      const pageW = pdf.internal.pageSize.getWidth()
      const pageH = pdf.internal.pageSize.getHeight()
      pdf.addImage(img, 'PNG', 0, 0, pageW, pageH)
      const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim()
      pdf.save(`KTA-${safe(member.nomor_anggota)}-${safe(member.nama_perusahaan)}.pdf`)
      toast.success('KTA berhasil diunduh sebagai PDF.')
    } catch (e) {
      toast.error(`Gagal membuat PDF: ${e instanceof Error ? e.message : 'Terjadi kesalahan'}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Kartu Tanda Anggota (KTA)"
      onClose={onClose}
      wide
      footer={
        <>
          <button onClick={onClose} className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">
            Tutup
          </button>
          <button onClick={() => void download()} disabled={busy} className="btn-primary">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download PDF KTA
          </button>
        </>
      }
    >
      <div ref={containerRef} className="flex w-full justify-center">
        <div
          className="overflow-hidden rounded-lg shadow-lg ring-1 ring-slate-200 dark:ring-slate-700"
          style={{ width: KTA_WIDTH * scale, height: KTA_HEIGHT * scale }}
        >
          <div
            style={{
              width: KTA_WIDTH,
              height: KTA_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            <KtaCard {...cardProps} />
          </div>
        </div>
      </div>
      {usedFallback && (
        <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
          Tanggal terbit KTA belum diisi, sehingga memakai tanggal input data. Isi lewat menu Edit Anggota agar tanggal sesuai.
        </p>
      )}

      {/* Kanvas asli 1000x707px tanpa transform untuk capture html2canvas */}
      <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
        <div ref={captureRef} style={{ width: KTA_WIDTH, height: KTA_HEIGHT }}>
          <KtaCard {...cardProps} />
        </div>
      </div>
    </Modal>
  )
}
