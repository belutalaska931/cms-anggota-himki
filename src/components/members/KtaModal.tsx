import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, ExternalLink, Loader2 } from 'lucide-react'
import Modal from '../Modal'
import KtaCard, { KTA_HEIGHT, KTA_WIDTH } from './KtaCard'
import { useToast } from '../../context/ToastContext'
import { formatCompanyName } from '../../lib/formatCompany'
import { resolveKtaDates } from '../../lib/kta'
import { generateProtectedKtaPdf } from '../../utils/securePdfManager'
import { logAuditActivity } from '../../utils/auditLogger'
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
  const [busyMode, setBusyMode] = useState<'download' | 'preview' | null>(null)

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

  const exportKta = async (mode: 'download' | 'preview') => {
    if (!captureRef.current) return
    setBusyMode(mode)
    try {
      await preloadImage('/kta-bg.jpg')
      const { fingerprint } = await generateProtectedKtaPdf({
        element: captureRef.current,
        width: KTA_WIDTH,
        height: KTA_HEIGHT,
        memberId: member.id,
        nomorAnggota: member.nomor_anggota,
        namaPerusahaan: displayName,
        dpdName,
        mode,
      })
      void logAuditActivity({
        module: 'Keanggotaan',
        action: mode === 'download' ? 'Unduh KTA Digital PDF' : 'Pratinjau KTA Digital PDF',
        targetId: member.id,
        targetLabel: `${displayName} (${member.nomor_anggota})`,
        details: {
          nomor_anggota: member.nomor_anggota,
          dpd: dpdName,
          id_dokumen: fingerprint,
        },
      })
      toast.success(
        mode === 'download'
          ? `KTA Digital terproteksi berhasil diunduh (${fingerprint}).`
          : `Pratinjau PDF KTA terproteksi dibuka (${fingerprint}).`,
      )
    } catch (e) {
      toast.error(`Gagal membuat PDF: ${e instanceof Error ? e.message : 'Terjadi kesalahan'}`)
    } finally {
      setBusyMode(null)
    }
  }

  const busy = busyMode !== null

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
          <button
            type="button"
            onClick={() => void exportKta('preview')}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-200 dark:hover:bg-[#1F3834]"
          >
            {busyMode === 'preview' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Pratinjau PDF
          </button>
          <button onClick={() => void exportKta('download')} disabled={busy} className="btn-primary">
            {busyMode === 'download' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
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
