import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Loader2, Plus, Search } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { formatCompanyName } from '../../lib/formatCompany'
import { isValidWebUrl, normalizeUrl } from '../../lib/smartFormat'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { generateKodeTiket, TIKET_KATEGORI, TIKET_PRIORITAS } from '../../types/helpdesk'
import { logAuditActivity } from '../../utils/auditLogger'
import type { Anggota } from '../../types/anggota'
import type { DpdGovernance } from '../../types'
import type { TiketAspirasi, TiketPrioritas } from '../../types/helpdesk'

interface Props {
  anggotaList: Anggota[]
  dpdList: DpdGovernance[]
  onClose: () => void
  onCreated: (ticket: TiketAspirasi) => void
}

export default function CreateTicketModal({ anggotaList, dpdList, onClose, onCreated }: Props) {
  const { user } = useAuth()
  const toast = useToast()

  const [companyQuery, setCompanyQuery] = useState('')
  const [anggotaId, setAnggotaId] = useState('')
  const [kategori, setKategori] = useState<string>(TIKET_KATEGORI[0])
  const [prioritas, setPrioritas] = useState<TiketPrioritas>('Normal')
  const [judul, setJudul] = useState('')
  const [kronologi, setKronologi] = useState('')
  const [lampiranUrl, setLampiranUrl] = useState('')
  const [busy, setBusy] = useState(false)

  const dpdMap = useMemo(() => new Map(dpdList.map((d) => [d.id, d.name])), [dpdList])

  const filteredCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase()
    const list = q
      ? anggotaList.filter((a) =>
          `${a.nama_perusahaan} ${a.nomor_anggota} ${dpdMap.get(a.dpd_id) ?? ''}`.toLowerCase().includes(q),
        )
      : anggotaList
    return list.slice(0, 120)
  }, [anggotaList, companyQuery, dpdMap])

  const selectedAnggota = useMemo(
    () => anggotaList.find((a) => a.id === anggotaId) ?? null,
    [anggotaList, anggotaId],
  )

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedAnggota) {
      toast.error('Pilih perusahaan anggota terlebih dahulu.')
      return
    }
    if (!judul.trim() || !kronologi.trim()) {
      toast.error('Judul singkat dan kronologi masalah wajib diisi.')
      return
    }

    const normUrl = normalizeUrl(lampiranUrl)
    if (normUrl && !isValidWebUrl(normUrl)) {
      toast.error('Tautan lampiran harus berupa URL yang valid (contoh: https://drive.google.com/...).')
      return
    }

    setBusy(true)
    try {
      let createdRow: TiketAspirasi | null = null
      let lastError: string | null = null

      for (let attempt = 0; attempt < 2; attempt++) {
        const kodeTiket = generateKodeTiket()
        const insertPayload = {
          kode_tiket: kodeTiket,
          anggota_id: selectedAnggota.id,
          dpd_id: selectedAnggota.dpd_id,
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
          .insert(insertPayload)
          .select('id, kode_tiket, anggota_id, dpd_id, user_id, kategori, prioritas, judul, kronologi, lampiran_url, status, tanggapan_dpd, tanggapan_dpp, created_at, updated_at')
          .single()

        if (!error && data) {
          createdRow = {
            ...(data as unknown as TiketAspirasi),
            anggota: {
              id: selectedAnggota.id,
              nama_perusahaan: selectedAnggota.nama_perusahaan,
              badan_usaha: selectedAnggota.badan_usaha,
              nomor_anggota: selectedAnggota.nomor_anggota,
            },
            dpd: {
              id: selectedAnggota.dpd_id,
              name: dpdMap.get(selectedAnggota.dpd_id) ?? 'DPD HIMKI',
            },
          }
          break
        }
        lastError = error?.message ?? 'Gagal menyimpan tiket.'
        if (error?.code !== '23505') break
      }

      if (!createdRow) {
        throw new Error(lastError ?? 'Gagal mencatat aspirasi anggota.')
      }

      toast.success(`Tiket ${createdRow.kode_tiket} berhasil dicatat.`)
      void logAuditActivity({
        module: 'Helpdesk & Aspirasi',
        action: 'Buat Tiket Aspirasi',
        targetId: createdRow.id,
        targetLabel: `${createdRow.kode_tiket} — ${createdRow.judul}`,
        details: {
          kode_tiket: createdRow.kode_tiket,
          perusahaan: formatCompanyName(selectedAnggota.nama_perusahaan, selectedAnggota.badan_usaha),
          dpd: dpdMap.get(selectedAnggota.dpd_id) ?? 'DPD HIMKI',
          kategori,
          prioritas,
        },
      })
      onCreated(createdRow)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Terjadi kesalahan saat mencatat aspirasi.')
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Catat Aspirasi / Keluhan Anggota"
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
            Batal
          </button>
          <button type="submit" form="create-ticket-form" disabled={busy} className="btn-primary">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Simpan Tiket Aspirasi
          </button>
        </>
      }
    >
      <form id="create-ticket-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Gunakan formulir ini untuk mencatat aspirasi atau kendala regulasi anggota yang masuk melalui WhatsApp, telepon, atau rapat DPD/DPP. Kode tiket (<code>HMK-YYYY-XXXX</code>) dibuat otomatis.
        </p>

        {/* Pilih Perusahaan Anggota */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F7F8F6]/70 p-3.5 dark:border-[#1F3834] dark:bg-[#0D1917]/60">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Perusahaan Anggota *
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={companyQuery}
              onChange={(e) => setCompanyQuery(e.target.value)}
              placeholder="Ketik nama perusahaan atau nomor KTA untuk menyaring…"
              className="input-base py-2 pl-9 text-xs"
            />
          </div>
          <select
            required
            value={anggotaId}
            onChange={(e) => setAnggotaId(e.target.value)}
            aria-label="Pilih Perusahaan Anggota"
            className="input-base text-xs"
          >
            <option value="">-- Pilih Perusahaan ({filteredCompanies.length} ditampilkan) --</option>
            {filteredCompanies.map((a) => (
              <option key={a.id} value={a.id}>
                {formatCompanyName(a.nama_perusahaan, a.badan_usaha)} · {a.nomor_anggota} ({dpdMap.get(a.dpd_id) ?? '-'})
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Kategori Regulasi / Layanan *
            </label>
            <select value={kategori} onChange={(e) => setKategori(e.target.value)} className="input-base">
              {TIKET_KATEGORI.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Tingkat Prioritas *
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
            Judul Singkat Masalah / Aspirasi *
          </label>
          <input
            required
            className="input-base"
            placeholder="contoh: Kendala penerbitan Dokumen V-Legal untuk pengiriman Eropa"
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Kronologi Lengkap Masalah *
          </label>
          <textarea
            required
            rows={4}
            className="input-base"
            placeholder="Jelaskan kronologi kendala, instansi terkait, dampak terhadap produksi/ekspor, serta dukungan yang diharapkan…"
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
      </form>
    </Modal>
  )
}
