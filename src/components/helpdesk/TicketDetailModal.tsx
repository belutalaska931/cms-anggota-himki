import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  Building2,
  CalendarClock,
  ExternalLink,
  FolderOpen,
  Landmark,
  Loader2,
  MessageSquareText,
  Save,
  ShieldAlert,
  Tag,
} from 'lucide-react'
import Modal from '../Modal'
import { TiketPrioritasBadge, TiketStatusBadge, TiketTimeline } from './TicketBadges'
import { supabase } from '../../lib/supabase'
import { formatCompanyName } from '../../lib/formatCompany'
import { formatLastLogin } from '../../lib/kta'
import { safeHttpUrl } from '../../lib/smartFormat'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { logAuditActivity } from '../../utils/auditLogger'
import type { TiketAspirasi, TiketStatus } from '../../types/helpdesk'

const DPD_ALLOWED_STATUSES: TiketStatus[] = [
  'Menunggu Respon DPD',
  'Ditangani DPD',
  'Dieskalasi ke DPP',
  'Selesai',
]

const DPP_ALLOWED_STATUSES: TiketStatus[] = [
  'Ditangani DPP',
  'Selesai',
  'Dieskalasi ke DPP',
  'Ditangani DPD',
]

interface Props {
  ticket: TiketAspirasi
  companyName: string
  dpdName: string
  onClose: () => void
  onSaved: (updated: TiketAspirasi) => void
}

export default function TicketDetailModal({ ticket, companyName, dpdName, onClose, onSaved }: Props) {
  const { profile } = useAuth()
  const toast = useToast()

  const isAdminDpd = profile?.role === 'admin_dpd'
  const isCentral = profile?.role === 'superadmin_dpp' || profile?.role === 'admin_pusat'

  const [status, setStatus] = useState<TiketStatus>(ticket.status)
  const [tanggapanDpd, setTanggapanDpd] = useState(ticket.tanggapan_dpd ?? '')
  const [tanggapanDpp, setTanggapanDpp] = useState(ticket.tanggapan_dpp ?? '')
  const [busy, setBusy] = useState(false)

  const safeAttachment = safeHttpUrl(ticket.lampiran_url)
  const displayCompany = ticket.anggota
    ? formatCompanyName(ticket.anggota.nama_perusahaan, ticket.anggota.badan_usaha ?? undefined)
    : companyName

  const statusOptions = isAdminDpd
    ? DPD_ALLOWED_STATUSES.includes(ticket.status)
      ? DPD_ALLOWED_STATUSES
      : [...DPD_ALLOWED_STATUSES, ticket.status]
    : DPP_ALLOWED_STATUSES.includes(ticket.status)
      ? DPP_ALLOWED_STATUSES
      : [...DPP_ALLOWED_STATUSES, ticket.status]

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isAdminDpd && !isCentral) return

    setBusy(true)
    try {
      const nowIso = new Date().toISOString()
      const patch = isAdminDpd
        ? {
            tanggapan_dpd: tanggapanDpd.trim() || null,
            status,
            updated_at: nowIso,
          }
        : {
            tanggapan_dpp: tanggapanDpp.trim() || null,
            status,
            updated_at: nowIso,
          }

      const { error } = await supabase
        .from('tiket_aspirasi')
        .update(patch)
        .eq('id', ticket.id)

      if (error) throw new Error(error.message)

      const updated: TiketAspirasi = {
        ...ticket,
        ...patch,
      }

      const statusChanged = ticket.status !== status
      const replyChanged = isAdminDpd
        ? (ticket.tanggapan_dpd ?? '').trim() !== tanggapanDpd.trim() && tanggapanDpd.trim().length > 0
        : (ticket.tanggapan_dpp ?? '').trim() !== tanggapanDpp.trim() && tanggapanDpp.trim().length > 0

      if (statusChanged) {
        void logAuditActivity({
          module: 'Helpdesk & Aspirasi',
          action: 'Ubah Status / Eskalasi Tiket',
          targetId: ticket.id,
          targetLabel: `${ticket.kode_tiket} — ${ticket.judul}`,
          details: {
            perusahaan: displayCompany,
            dpd: dpdName,
            status_lama: ticket.status,
            status_baru: status,
            eskalasi: status === 'Dieskalasi ke DPP' ? 'DPD -> DPP Pusat' : undefined,
          },
        })
      }

      if (replyChanged) {
        const replyText = (isAdminDpd ? tanggapanDpd : tanggapanDpp).trim()
        void logAuditActivity({
          module: 'Helpdesk & Aspirasi',
          action: 'Balas Tiket Aspirasi',
          targetId: ticket.id,
          targetLabel: `${ticket.kode_tiket} — ${ticket.judul}`,
          details: {
            perusahaan: displayCompany,
            jenjang: isAdminDpd ? 'DPD Wilayah' : 'DPP Pusat',
            status_tiket: status,
            ringkasan_balasan: replyText.length > 140 ? `${replyText.slice(0, 140)}…` : replyText,
          },
        })
      }

      toast.success(`Tiket ${ticket.kode_tiket} berhasil diperbarui (${status}).`)
      onSaved(updated)
    } catch (err) {
      toast.error(`Gagal menyimpan tindak lanjut: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={`Penanganan Tiket · ${ticket.kode_tiket}`}
      onClose={busy ? () => undefined : onClose}
      wide
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#1F3834]"
          >
            Tutup
          </button>
          {(isAdminDpd || isCentral) && (
            <button type="submit" form="ticket-detail-form" disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Simpan Tindak Lanjut
            </button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        {/* Header Ringkasan Tiket */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#0D6E62]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#08473F] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
                  {ticket.kode_tiket}
                </span>
                <TiketPrioritasBadge prioritas={ticket.prioritas} />
                <TiketStatusBadge status={status} />
              </div>
              <h3 className="mt-2 text-base font-extrabold text-slate-900 dark:text-white">{ticket.judul}</h3>
            </div>
            <div className="text-right text-[11px] text-slate-500 dark:text-slate-400">
              <div className="inline-flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5" /> Masuk: {formatLastLogin(ticket.created_at)}
              </div>
              {ticket.updated_at && <div>Diperbarui: {formatLastLogin(ticket.updated_at)}</div>}
            </div>
          </div>

          <div className="grid gap-2 border-t border-slate-200/80 pt-3 text-xs sm:grid-cols-3 dark:border-[#1F3834]">
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#0D6E62] dark:text-[#2DD4BF]" />
              <span className="truncate font-semibold" title={displayCompany}>
                {displayCompany}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Landmark className="h-3.5 w-3.5 shrink-0 text-[#D4A338]" />
              <span className="truncate">{dpdName}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Tag className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{ticket.kategori}</span>
            </div>
          </div>
        </div>

        {/* Pelacakan Tahap Eskalasi */}
        <TiketTimeline status={status} />

        {/* Kronologi Masalah & Lampiran */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
            <MessageSquareText className="h-4 w-4" /> Kronologi Masalah / Aspirasi Anggota
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {ticket.kronologi}
          </p>

          {safeAttachment && (
            <div className="mt-3 border-t border-slate-100 pt-3 dark:border-[#1F3834]">
              <a
                href={safeAttachment}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D6E62]/30 bg-teal-50/60 px-3 py-1.5 text-xs font-semibold text-[#0D6E62] transition hover:bg-teal-100/70 dark:border-[#2DD4BF]/30 dark:bg-teal-500/15 dark:text-[#2DD4BF]"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Buka Bukti / Lampiran Google Drive
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>

        {/* Form Tindak Lanjut Berjenjang (DPD vs DPP Pusat) */}
        <form id="ticket-detail-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ubah Status Penanganan Tiket
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TiketStatus)}
                className="input-base"
              >
                {statusOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            {isAdminDpd && (
              <div className="flex items-end">
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    Pilih <strong>Dieskalasi ke DPP</strong> apabila kendala memerlukan advokasi regulasi tingkat pusat atau kementerian.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Catatan & Tindak Lanjut DPD */}
          <div className="rounded-xl border border-slate-200 bg-[#F7F8F6]/70 p-4 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#08473F] dark:text-[#2DD4BF]">
              Catatan &amp; Tindak Lanjut DPD Wilayah
            </label>
            {isAdminDpd ? (
              <textarea
                rows={4}
                className="input-base"
                placeholder="Tuliskan hasil verifikasi lapangan, langkah pendampingan DPD, atau alasan eskalasi ke DPP Pusat…"
                value={tanggapanDpd}
                onChange={(e) => setTanggapanDpd(e.target.value)}
              />
            ) : (
              <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                {ticket.tanggapan_dpd?.trim() || (
                  <span className="italic text-slate-400">Belum ada catatan tindak lanjut dari DPD.</span>
                )}
              </p>
            )}
          </div>

          {/* Keputusan / Advokasi Resmi DPP Pusat */}
          <div className="rounded-xl border border-[#D4A338]/40 bg-[#FCF7E8]/60 p-4 dark:border-[#D4A338]/30 dark:bg-[#D4A338]/10">
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#7E5918] dark:text-[#EED48E]">
              Keputusan / Advokasi Resmi DPP Pusat
            </label>
            {isCentral ? (
              <textarea
                rows={4}
                className="input-base"
                placeholder="Tuliskan sikap resmi DPP HIMKI, tindak lanjut advokasi ke kementerian/instansi terkait, atau solusi akhir…"
                value={tanggapanDpp}
                onChange={(e) => setTanggapanDpp(e.target.value)}
              />
            ) : (
              <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                {ticket.tanggapan_dpp?.trim() || (
                  <span className="italic text-slate-500 dark:text-slate-400">
                    Belum ada tanggapan resmi dari DPP Pusat.
                  </span>
                )}
              </p>
            )}
          </div>
        </form>
      </div>
    </Modal>
  )
}
