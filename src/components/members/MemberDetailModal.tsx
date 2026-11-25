import { useState } from 'react'
import { ExternalLink, FileText, Loader2 } from 'lucide-react'
import Modal from '../Modal'
import { CompanyLogo, SkalaBadge, StatusBadge } from './MemberParts'
import { supabase } from '../../lib/supabase'
import { formatCompanyName } from '../../lib/formatCompany'
import { maskEmail, maskPhone } from '../../lib/mask'
import { useUI } from '../../context/UIContext'
import { useToast } from '../../context/ToastContext'
import type { Anggota } from '../../types/anggota'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium">{children || '-'}</dd>
    </div>
  )
}

const Link = ({ href }: { href: string | null }) =>
  href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-navy underline dark:text-gold">
      {href} <ExternalLink className="h-3 w-3" />
    </a>
  ) : null

export default function MemberDetailModal({ member, dpdName, onClose }: { member: Anggota; dpdName: string; onClose: () => void }) {
  const { privacy } = useUI()
  const toast = useToast()
  const [opening, setOpening] = useState(false)

  const openDoc = async () => {
    if (!member.dokumen_legalitas_url) return
    setOpening(true)
    const win = window.open('', '_blank')
    const { data, error } = await supabase.storage
      .from('himki-legalitas')
      .createSignedUrl(member.dokumen_legalitas_url, 60)
    setOpening(false)
    if (error || !data) {
      win?.close()
      toast.error(`Gagal membuka dokumen: ${error?.message ?? 'tidak diketahui'}`)
      return
    }
    if (win) {
      win.opener = null
      win.location.href = data.signedUrl
    } else {
      window.location.href = data.signedUrl
    }
  }

  return (
    <Modal title="Detail Anggota" onClose={onClose} wide>
      <div className="mb-5 flex items-center gap-4">
        <CompanyLogo url={member.logo_url} name={member.nama_perusahaan} size={64} />
        <div>
          <div className="text-lg font-bold">{formatCompanyName(member.nama_perusahaan, member.badan_usaha)}</div>
          <div className="text-sm text-slate-500 dark:text-slate-400">No. Anggota: {member.nomor_anggota}</div>
          <div className="mt-1 flex gap-2">
            <SkalaBadge value={member.skala_usaha} />
            <StatusBadge value={member.status_keanggotaan} />
          </div>
        </div>
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Row label="DPD">{dpdName}</Row>
        <Row label="Kota/Kabupaten">{member.kota_kabupaten}</Row>
        <Row label="Alamat Lengkap">{member.alamat_lengkap}</Row>
        <Row label="Nama PIC">{member.nama_pic}</Row>
        <Row label="Email Utama">{privacy ? maskEmail(member.email_utama) : member.email_utama}</Row>
        <Row label="Telepon PIC">{privacy ? maskPhone(member.telepon_pic) : member.telepon_pic}</Row>
        <Row label="Website"><Link href={member.website_url} /></Row>
        <Row label="Katalog"><Link href={member.katalog_url} /></Row>
      </dl>
      <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="mb-2 text-xs text-slate-500 dark:text-slate-400">Dokumen Legalitas (NIB/Akta)</div>
        {member.dokumen_legalitas_url ? (
          <button onClick={() => void openDoc()} disabled={opening} className="btn-primary">
            {opening ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Buka Dokumen Legalitas
          </button>
        ) : (
          <span className="text-sm text-slate-500">Belum diunggah</span>
        )}
      </div>
    </Modal>
  )
}
