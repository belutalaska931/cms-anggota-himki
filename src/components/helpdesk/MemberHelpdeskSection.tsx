import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Building2,
  CalendarClock,
  ClipboardList,
  ExternalLink,
  FolderOpen,
  Landmark,
  LifeBuoy,
  Loader2,
  MessageSquarePlus,
  Send,
  Tag,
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
import { sanitizeUserError } from '../../utils/security'
import type { Anggota } from '../../types/anggota'
import type { TiketAspirasi, TiketPrioritas } from '../../types/helpdesk'

interface Props {
  member: Anggota
  dpdName: string
}

type MemberHelpdeskTab = 'buat' | 'riwayat'

export default function MemberHelpdeskSection({ member, dpdName }: Props) {
  const { user } = useAuth()
  const toast = useToast()
  const {
    tiketList,
    tiketSchemaPending,
    tiketLoading,
    tiketHasData,
    ensureTiketFresh,
    invalidateTiket,
    upsertCachedTiket,
  } = useDataCache()

  const myTickets = useMemo(
    () =>
      tiketList.filter(
        (t) => t.anggota_id === member.id || (Boolean(user?.id) && t.user_id === user?.id),
      ),
    [tiketList, member.id, user?.id],
  )

  const activeCount = useMemo(
    () => myTickets.filter((t) => t.status !== 'Selesai').length,
    [myTickets],
  )

  const [activeTab, setActiveTab] = useState<MemberHelpdeskTab>(() =>
    tiketList.some((t) => t.anggota_id === member.id || (Boolean(user?.id) && t.user_id === user?.id))
      ? 'riwayat'
      : 'buat',
  )

  const [kategori, setKategori] = useState<string>(TIKET_KATEGORI[0])
  const [prioritas, setPrioritas] = useState<TiketPrioritas>('Normal')
  const [judul, setJudul] = useState('')
  const [kronologi, setKronologi] = useState('')
  const [lampiranUrl, setLampiranUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    ensureTiketFresh()
  }, [ensureTiketFresh])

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
          .select(
            'id, kode_tiket, anggota_id, dpd_id, user_id, kategori, prioritas, judul, kronologi, lampiran_url, status, tanggapan_dpd, tanggapan_dpp, created_at, updated_at',
          )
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
        module: 'Portal Mandiri Anggota',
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
      setActiveTab('riwayat')
      toast.success(`Tiket ${created.kode_tiket} berhasil dikirim ke ${dpdName}.`)
      void invalidateTiket()
    } catch (err) {
      toast.error(sanitizeUserError(err, 'Terjadi kesalahan saat mengirim aspirasi.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner Ringkas Layanan Advokasi */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
          >
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Layanan Advokasi &amp; Helpdesk HIMKI
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Sampaikan kendala regulasi (SVLK/V-Legal, bahan baku, ekspor/kepabeanan, pameran, pembiayaan, KTA) dan pantau tindak lanjut resmi dari <strong>{dpdName}</strong> hingga <strong>DPP Pusat</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-base font-extrabold text-slate-900 dark:text-white">{myTickets.length}</div>
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Total Tiket</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-base font-extrabold" style={{ color: 'var(--accent-primary)' }}>
              {activeCount}
            </div>
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Sedang Diproses</div>
          </div>
        </div>
      </div>

      {tiketSchemaPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          Layanan Helpdesk sedang dalam proses aktivasi database oleh Sekretariat DPP HIMKI.
        </div>
      )}

      {/* Tab Switcher: Buat Pengaduan / Aspirasi Baru vs Riwayat Tiket Saya */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-[#1F3834] dark:bg-[#132421]">
        <button
          type="button"
          onClick={() => setActiveTab('buat')}
          disabled={tiketSchemaPending}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
            activeTab === 'buat'
              ? 'tab-accent-active shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
          }`}
        >
          <MessageSquarePlus className="h-4 w-4 shrink-0" />
          Buat Pengaduan / Aspirasi Baru
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('riwayat')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
            activeTab === 'riwayat'
              ? 'tab-accent-active shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
          }`}
        >
          <ClipboardList className="h-4 w-4 shrink-0" />
          Riwayat Tiket Saya ({myTickets.length})
          {activeCount > 0 && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                activeTab === 'riwayat' ? 'bg-white/25 text-current' : 'bg-rose-500 text-white'
              }`}
            >
              {activeCount} aktif
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: FORMULIR BUAT PENGADUAN / ASPIRASI BARU */}
      {activeTab === 'buat' && (
        <form onSubmit={(e) => void handleSubmit(e)} className="card space-y-4 p-5 sm:p-6">
          <div className="border-b border-slate-200/80 pb-3 dark:border-[#1F3834]">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Formulir Pengajuan Keluhan / Aspirasi Perusahaan
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Tiket akan diteruskan pertama kali ke <strong>{dpdName}</strong> dengan kode pelacakan otomatis{' '}
              <code>HMK-YYYY-XXXX</code> dan dapat dieskalasi ke Sekretariat DPP Pusat bila diperlukan.
            </p>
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
              Kronologi Masalah / Aspirasi *
            </label>
            <textarea
              required
              rows={5}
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-[#1F3834]">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Identitas pengirim otomatis terhubung ke perusahaan <strong>{member.nama_perusahaan}</strong>.
            </span>
            <button type="submit" disabled={submitting || tiketSchemaPending} className="btn-primary text-xs">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Kirim Tiket Aspirasi
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: RIWAYAT TIKET SAYA */}
      {activeTab === 'riwayat' && (
        <>
          {showSkeleton ? (
            <div className="card space-y-3 p-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
              ))}
            </div>
          ) : myTickets.length === 0 ? (
            <div className="card space-y-3 p-10 text-center">
              <LifeBuoy className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Belum ada tiket pengaduan atau aspirasi yang diajukan
              </div>
              <p className="mx-auto max-w-md text-xs text-slate-500 dark:text-slate-400">
                Jika perusahaan Anda menghadapi kendala regulasi, ekspor, bahan baku, atau membutuhkan bantuan sekretariat HIMKI, silakan buat tiket baru.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  disabled={tiketSchemaPending}
                  onClick={() => setActiveTab('buat')}
                  className="btn-primary text-xs"
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  Buat Pengaduan / Aspirasi Baru
                </button>
              </div>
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
                          <span className="badge-accent rounded px-2 py-0.5 font-mono text-xs font-bold">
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
                            className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                            style={{ color: 'var(--accent-text)' }}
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
                          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
                            <div
                              className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide"
                              style={{ color: 'var(--accent-text)' }}
                            >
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
        </>
      )}
    </div>
  )
}
