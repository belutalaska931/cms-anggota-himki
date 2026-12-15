import { useState } from 'react'
import type { FormEvent } from 'react'
import { Loader2, Lock } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { logAuditActivity } from '../../utils/auditLogger'
import {
  buildWhatsappUrl,
  normalizeInstagramHandle,
  normalizeYouthKategori,
  YOUTH_KATEGORI_PERAN,
} from '../../types/youth'
import type { YouthKategoriPeran, YouthMember } from '../../types/youth'
import type { Dpd } from '../../types'

interface Props {
  member: YouthMember | null
  dpds: Dpd[]
  onClose: () => void
  onSaved: (saved?: YouthMember) => void
}

export default function YouthFormModal({ member, dpds, onClose, onSaved }: Props) {
  const { profile } = useAuth()
  const toast = useToast()
  const isAdminDpd = profile?.role === 'admin_dpd'
  const lockedDpdId = isAdminDpd ? (profile?.dpd_id ?? '') : ''

  const [namaLengkap, setNamaLengkap] = useState(member?.nama_lengkap ?? '')
  const [dpdId, setDpdId] = useState(
    lockedDpdId || member?.dpd_id || (dpds.length === 1 ? dpds[0].id : ''),
  )
  const [namaUsaha, setNamaUsaha] = useState(
    member?.nama_usaha && member.nama_usaha !== '-' ? member.nama_usaha : '',
  )
  const [kategoriPeran, setKategoriPeran] = useState<YouthKategoriPeran>(
    member?.kategori_peran ? normalizeYouthKategori(member.kategori_peran) : 'Anggota Youth',
  )
  const [noWhatsapp, setNoWhatsapp] = useState(member?.no_whatsapp ?? '')
  const [instagram, setInstagram] = useState(member?.instagram ?? '')
  const [keterangan, setKeterangan] = useState(member?.keterangan ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const waPreview = buildWhatsappUrl(noWhatsapp)
  const igPreview = normalizeInstagramHandle(instagram)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const cleanName = namaLengkap.trim()
    const targetDpdId = lockedDpdId || dpdId

    if (!cleanName) {
      setError('Nama Lengkap wajib diisi.')
      return
    }
    if (!targetDpdId) {
      setError('DPD Wilayah wajib dipilih.')
      return
    }

    const cleanUsaha = namaUsaha.trim() || '-'
    const cleanWa = noWhatsapp.trim() || null
    const cleanIgHandle = normalizeInstagramHandle(instagram)
    const cleanIg = cleanIgHandle ? `@${cleanIgHandle}` : instagram.trim() || null
    const cleanKet = keterangan.trim() || null

    const payload = {
      nama_lengkap: cleanName,
      dpd_id: targetDpdId,
      nama_usaha: cleanUsaha,
      kategori_peran: kategoriPeran,
      no_whatsapp: cleanWa,
      instagram: cleanIg,
      keterangan: cleanKet,
    }

    setSaving(true)
    try {
      if (member) {
        let q = supabase
          .from('youth_members')
          .update(payload)
          .eq('id', member.id)
        if (lockedDpdId) q = q.eq('dpd_id', lockedDpdId)
        const { data, error: updateErr } = await q.select().single()
        if (updateErr) throw updateErr
        const saved = (data as unknown as YouthMember) ?? { ...member, ...payload }
        void logAuditActivity({
          module: 'Youth HIMKI',
          action: 'Perbarui Anggota Youth',
          targetId: saved.id,
          targetLabel: cleanName,
          details: {
            nama_usaha: cleanUsaha,
            kategori_peran: kategoriPeran,
            dpd: dpds.find((d) => d.id === targetDpdId)?.name ?? targetDpdId,
          },
        })
        toast.success(`Data Youth "${cleanName}" berhasil diperbarui.`)
        onSaved(saved)
      } else {
        const { data, error: insertErr } = await supabase
          .from('youth_members')
          .insert(payload)
          .select()
          .single()
        if (insertErr) throw insertErr
        const saved = (data as unknown as YouthMember) ?? undefined
        void logAuditActivity({
          module: 'Youth HIMKI',
          action: 'Tambah Anggota Youth',
          targetId: saved?.id,
          targetLabel: cleanName,
          details: {
            nama_usaha: cleanUsaha,
            kategori_peran: kategoriPeran,
            dpd: dpds.find((d) => d.id === targetDpdId)?.name ?? targetDpdId,
          },
        })
        toast.success(`Anggota Youth "${cleanName}" berhasil ditambahkan.`)
        onSaved(saved)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data Youth HIMKI.'
      setError(msg)
      toast.error(`Gagal menyimpan: ${msg}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={member ? 'Edit Anggota Youth HIMKI' : 'Tambah Anggota Youth HIMKI'}
      onClose={saving ? () => undefined : onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#1F3834]"
          >
            Batal
          </button>
          <button
            type="submit"
            form="youth-form"
            disabled={saving}
            className="btn-primary"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {member ? 'Simpan Perubahan' : 'Simpan Anggota Youth'}
          </button>
        </>
      }
    >
      <form id="youth-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="youth-nama" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Nama Lengkap <span className="text-red-500">*</span>
          </label>
          <input
            id="youth-nama"
            type="text"
            required
            autoFocus
            value={namaLengkap}
            onChange={(e) => setNamaLengkap(e.target.value)}
            placeholder="Contoh: Raka Pratama"
            className="input-base"
          />
        </div>

        <div>
          <label htmlFor="youth-dpd" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            DPD Wilayah <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <select
              id="youth-dpd"
              required
              value={lockedDpdId || dpdId}
              onChange={(e) => setDpdId(e.target.value)}
              disabled={isAdminDpd}
              className="input-base disabled:cursor-not-allowed disabled:opacity-75"
            >
              <option value="">-- Pilih Wilayah DPD --</option>
              {dpds.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {isAdminDpd && (
              <Lock className="pointer-events-none absolute right-8 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            )}
          </div>
          {isAdminDpd && (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Wilayah DPD dikunci otomatis sesuai hak akses Admin DPD Anda.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="youth-usaha" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Perusahaan / Nama Usaha <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <input
            id="youth-usaha"
            type="text"
            value={namaUsaha}
            onChange={(e) => setNamaUsaha(e.target.value)}
            placeholder='Kosongkan jika belum ada (otomatis "-")'
            className="input-base"
          />
        </div>

        <div>
          <label htmlFor="youth-kategori" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Kategori Peran
          </label>
          <select
            id="youth-kategori"
            value={kategoriPeran}
            onChange={(e) => setKategoriPeran(e.target.value as YouthKategoriPeran)}
            className="input-base"
          >
            {YOUTH_KATEGORI_PERAN.map((kat) => (
              <option key={kat} value={kat}>
                {kat}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="youth-wa" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Nomor WhatsApp <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <input
              id="youth-wa"
              type="tel"
              value={noWhatsapp}
              onChange={(e) => setNoWhatsapp(e.target.value)}
              placeholder="081234567890"
              className="input-base"
            />
            {waPreview && (
              <p className="mt-1 truncate text-[11px] text-emerald-600 dark:text-emerald-400">
                Link: {waPreview.replace('https://', '')}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="youth-ig" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Akun Instagram <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <input
              id="youth-ig"
              type="text"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@username"
              className="input-base"
            />
            {igPreview && (
              <p className="mt-1 truncate text-[11px] text-pink-600 dark:text-pink-400">
                instagram.com/{igPreview}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="youth-ket" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Keterangan / Afiliasi Keluarga atau Bidang Minat{' '}
            <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <textarea
            id="youth-ket"
            rows={3}
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            placeholder="Contoh: Generasi ke-2 PT. Kayu Nusantara / Fokus desain furnitur rotan & ekspor"
            className="input-base resize-none"
          />
        </div>
      </form>
    </Modal>
  )
}
