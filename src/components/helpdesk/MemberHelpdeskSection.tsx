import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Building2,
  CalendarClock,
  ExternalLink,
  FolderOpen,
  Landmark,
  LifeBuoy,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Tag,
  X,
} from 'lucide-react'
import { TiketPrioritasBadge, TiketStatusBadge, TiketTimeline } from './TicketBadges'
import { supabase } from '../../lib/supabase'
import { formatLastLogin } from '../../lib/kta'
import { isValidWebUrl, normalizeUrl, safeHttpUrl } from '../../lib/smartFormat'
import { useAuth } from '../../context/AuthContext'
import { useDataCache } from '../../context/DataCacheContext'
import { useToast } from '../../context/ToastContext'
import { generateKodeTiket, TIKET_KATEGORI, TIKET_PRIORITAS } from '../../types/helpdesk'
import { logAuditActivity } from '../../utils/auditLogger'
import type { Anggota } from '../../types/anggota'
import type { TiketAspirasi, TiketPrioritas } from '../../types/helpdesk'

interface Props {
  member: Anggota
  dpdName: string
}

export default function MemberHelpdeskSection({ member, dpdName }: Props) {
  const { user } = useAuth()
  const toast = useToast()
  const {
    tiketList,
    tiketSchemaPending,
    tiketLoading,
    tiketRefreshing,
    tiketHasData,
    ensureTiketFresh,
    invalidateTiket,
    upsertCachedTiket,
  } = useDataCache()

  const [formOpen, setFormOpen] = useState(false)
  const [kategori, setKategori] = useState<string>(TIKET_KATEGORI[0])
  const [prioritas, setPrioritas] = useState<TiketPrioritas>('Normal')
  const [judul, setJudul] = useState('')
  const [kronologi, setKronologi] = useState('')
  const [lampiranUrl, setLampiranUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    ensureTiketFresh()
  }, [ensureTiketFresh])

  const myTickets = useMemo(
    () => tiketList.filter((t) => t.anggota_id === member.id),
    [tiketList, member.id],
  )

  const showSkeleton = tiketLoading && !tiketHasData

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!judul.trim() || !kronologi.trim()) {
      toast.error('Judul singkat dan kronologi masalah wajib diisi.')
      return
    }
    const normUrl = normalizeUrl(lampiranUrl)
    if (normUrl && !isValidWebUrl(normUrl)) {
      toast.error('Link bukti pendukung harus berupa URL yang valid (contoh: https://drive.google.com/...).')
      return
    }

    setSubmitting(true)
    try {
      let created: TiketAspirasi | null = null
      let lastError: string | null = null

      for (let attempt = 0; attempt < 2; attempt++) {
        const kodeTiket = generateKodeTiket()
        const payload = {
          kode_tiket: kodeTiket,
          anggota_id: member.id,
          dpd_id: member.dpd_id,
          user_id: user?.id ?? null,
          kategori,
          prioritas,
          judul: judul.trim(),
          kronologi: kronologi.trim(),
          lampiran_url: normUrl || null,
          status: 'Menunggu Respon DPD' as const,
        }

        const { data, error } = await supabase
          .from('tiket_aspirasi')
          .insert(payload)
          .select('id, kode_tiket, anggota_id, dpd_id, user_id, kategori, prioritas, judul, kronologi, lampiran_url, status, tanggapan_dpd, tanggapan_dpp, created_at, updated_at')
          .single()

        if (!error && data) {
          created = {
            ...(data as unknown as TiketAspirasi),
            anggota: {
              id: member.id,
              nama_perusahaan: member.nama_perusahaan,
              badan_usaha: member.badan_usaha,
              nomor_anggota: member.nomor_anggota,
            },
            dpd: {
              id: member.dpd_id,
              name: dpdName,
            },
          }
          break
        }
        lastError = error?.message ?? 'Gagal mengirim tiket aspirasi.'
        if (error?.code !== '23505') break
      }

      if (!created) throw new Error(lastError ?? 'Gagal mengajukan keluhan / aspirasi.')

      upsertCachedTiket(created)
      void logAuditActivity({
        module: 'Helpdesk & Aspirasi',
        action: 'Buat Tiket Aspirasi',
        targetId: created.id,
        targetLabel: `${created.kode_tiket} — ${created.judul}`,
        details: {
          kode_tiket: created.kode_tiket,
          perusahaan: member.nama_perusahaan,
          dpd: dpdName,
          kategori,
          prioritas,
          sumber: 'Portal Mandiri Anggota',
        },
      })
      setJudul('')
      setKronologi('')
      setLampiranUrl('')
      setPrioritas('Normal')
      setFormOpen(false)
      toast.success(`Tiket ${created.kode_tiket} berhasil dikirim ke ${dpdName}.`)
      void invalidateTiket()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim aspirasi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Bagian Helpdesk Anggota */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0D6E62]/10 text-[#0D6E62] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#08473F] dark:text-[#2DD4BF]">
              Layanan Advokasi &amp; Helpdesk HIMKI
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              Ajukan kendala regulasi (SVLK/V-Legal, bahan baku, ekspor/kepabeanan, pameran, pembiayaan, KTA) dan pantau tindak lanjut dari <strong>{dpdName}</strong> hingga <strong>DPP Pusat</strong> secara waktu nyata.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void invalidateTiket()}
            disabled={showSkeleton || tiketRefreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200 dark:hover:bg-[#1F3834]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${tiketRefreshing ? 'animate-spin text-gold' : ''}`} />
            Segarkan
          </button>
          <button
            type="button"
            disabled={tiketSchemaPending}
            onClick={() => setFormOpen((v) => !v)}
            className="btn-primary text-xs"
          >
            {formOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {formOpen ? 'Tutup Form' : '+ Ajukan Keluhan / Aspirasi Baru'}
          </button>
        </div>
      </div>

      {tiketSchemaPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          Layanan Helpdesk sedang dalam proses aktivasi database oleh Sekretariat DPP HIMKI.
        </div>
      )}

      {/* Form Pengajuan Aspirasi Baru */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="card space-y-4 border-[#0D6E62]/30 bg-teal-50/30 p-5 dark:border-[#2DD4BF]/30 dark:bg-[#132421]"
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-[#1F3834]">
            <div>
              <h3 className="text-sm font-bold text-[#08473F] dark:text-[#2DD4BF]">
                Formulir Pengajuan Keluhan / Aspirasi Perusahaan
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tiket akan diteruskan pertama kali ke <strong>{dpdName}</strong> dengan kode pelacakan otomatis <code>HMK-YYYY-XXXX</code>.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Kategori Masalah / Aspirasi *
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="input-base"
              >
                {TIKET_KATEGORI.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Prioritas *
              </label>
              <select
                value={prioritas}
                onChange={(e) => setPrioritas(e.target.value as TiketPrioritas)}
                className="input-base"
              >
                {TIKET_PRIORITAS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Judul Singkat *
            </label>
            <input
              required
              className="input-base"
              placeholder="contoh: Kendala pemeriksaan karantina / sertifikat SVLK untuk pengiriman kontainer"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Kronologi Masalah *
            </label>
            <textarea
              required
              rows={4}
              className="input-base"
              placeholder="Uraikan kronologi kejadian, instansi/aturan terkait, serta dukungan advokasi yang perusahaan Anda butuhkan…"
              value={kronologi}
              onChange={(e) => setKronologi(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Link Bukti Pendukung Google Drive (opsional)
            </label>
            <input
              type="url"
              className="input-base"
              placeholder="https://drive.google.com/drive/folders/..."
              value={lampiranUrl}
              onChange={(e) => setLampiranUrl(e.target.value)}
              onBlur={() => setLampiranUrl(normalizeUrl(lampiranUrl))}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1F3834]"
            >
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary text-xs">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Kirim Tiket Aspirasi
            </button>
          </div>
        </form>
      )}

      {/* Daftar Tiket Milik Perusahaan */}
      {showSkeleton ? (
        <div className="card space-y-3 p-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-[#0D1917]" />
          ))}
        </div>
      ) : myTickets.length === 0 ? (
        <div className="card p-10 text-center">
          <LifeBuoy className="mx-auto mb-2.5 h-9 w-9 text-slate-300 dark:text-slate-600" />
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Belum ada tiket aspirasi atau kendala yang diajukan
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Klik tombol <strong>+ Ajukan Keluhan / Aspirasi Baru</strong> bila perusahaan Anda membutuhkan bantuan atau advokasi regulasi dari HIMKI.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {myTickets.map((t) => {
            const safeAttachment = safeHttpUrl(t.lampiran_url)
            return (
              <div key={t.id} className="card space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#0D6E62]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#08473F] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]">
                        {t.kode_tiket}
                      </span>
                      <TiketPrioritasBadge prioritas={t.prioritas} />
                      <TiketStatusBadge status={t.status} />
                    </div>
                    <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">{t.judul}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Tag className="h-3.5 w-3.5" /> {t.kategori}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" /> Diajukan {formatLastLogin(t.created_at)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pelacakan Status Waktu Nyata */}
                <TiketTimeline status={t.status} />

                {/* Kronologi */}
                <div className="rounded-xl border border-slate-200/80 bg-[#F7F8F6]/70 p-3.5 text-sm leading-relaxed text-slate-700 dark:border-[#1F3834] dark:bg-[#0D1917]/60 dark:text-slate-200">
                  <p className="whitespace-pre-wrap">{t.kronologi}</p>
                  {safeAttachment && (
                    <div className="mt-2.5 border-t border-slate-200/70 pt-2.5 dark:border-[#1F3834]">
                      <a
                        href={safeAttachment}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6E62] hover:underline dark:text-[#2DD4BF]"
                      >
                        <FolderOpen className="h-3.5 w-3.5" /> Lampiran Bukti Google Drive
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Kotak Balasan Resmi Pengurus DPD & DPP */}
                {(t.tanggapan_dpd?.trim() || t.tanggapan_dpp?.trim()) && (
                  <div className="grid gap-3 md:grid-cols-2">
                    {t.tanggapan_dpd?.trim() && (
                      <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 dark:border-[#1F3834] dark:bg-teal-500/10">
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#08473F] dark:text-[#2DD4BF]">
                          <Building2 className="h-3.5 w-3.5" /> Tanggapan Resmi {dpdName}
                        </div>
                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                          {t.tanggapan_dpd}
                        </p>
                      </div>
                    )}
                    {t.tanggapan_dpp?.trim() && (
                      <div className="rounded-xl border border-[#D4A338]/40 bg-[#FCF7E8]/70 p-3.5 dark:border-[#D4A338]/30 dark:bg-[#D4A338]/15">
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#7E5918] dark:text-[#EED48E]">
                          <Landmark className="h-3.5 w-3.5" /> Keputusan &amp; Advokasi Resmi DPP Pusat
                        </div>
                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                          {t.tanggapan_dpp}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
