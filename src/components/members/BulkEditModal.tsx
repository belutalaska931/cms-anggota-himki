import { useState } from 'react'
import type { FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { addYears, parseDateOnly, toIsoDate } from '../../lib/kta'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { SKALA_USAHA, STATUS_KEANGGOTAAN } from '../../types/anggota'
import type { SkalaUsaha, StatusKeanggotaan } from '../../types/anggota'
import type { Dpd } from '../../types'

interface Props {
  selectedIds: string[]
  dpds: Dpd[]
  onClose: () => void
  onSaved: () => void
}

export default function BulkEditModal({ selectedIds, dpds, onClose, onSaved }: Props) {
  const { profile } = useAuth()
  const toast = useToast()
  const canEditDpd = profile?.role === 'superadmin_dpp' || profile?.role === 'admin_pusat'

  const [useStatus, setUseStatus] = useState(false)
  const [status, setStatus] = useState<StatusKeanggotaan>('Aktif')

  const [useSkala, setUseSkala] = useState(false)
  const [skala, setSkala] = useState<SkalaUsaha>('UMKM')

  const [useDpd, setUseDpd] = useState(false)
  const [dpdId, setDpdId] = useState('')

  const [useKta, setUseKta] = useState(false)
  const [terbitKta, setTerbitKta] = useState('')
  const [berlakuSampai, setBerlakuSampai] = useState('')
  const [berlakuTouched, setBerlakuTouched] = useState(false)

  const [busy, setBusy] = useState(false)

  const activeFieldCount = [useStatus, useSkala, canEditDpd && useDpd, useKta].filter(Boolean).length

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (activeFieldCount === 0) {
      toast.error('Centang minimal satu kolom yang ingin diubah secara massal.')
      return
    }
    if (canEditDpd && useDpd && !dpdId) {
      toast.error('Pilih wilayah DPD tujuan.')
      return
    }
    if (useKta) {
      if (!terbitKta && !berlakuSampai) {
        toast.error('Isi minimal Tanggal Terbit KTA atau Berlaku Sampai.')
        return
      }
      if (terbitKta && berlakuSampai && berlakuSampai < terbitKta) {
        toast.error('Tanggal Berlaku Sampai harus setelah Tanggal Terbit KTA.')
        return
      }
    }

    const patch: Record<string, string | null> = {}
    if (useStatus) patch.status_keanggotaan = status
    if (useSkala) patch.skala_usaha = skala
    if (canEditDpd && useDpd) patch.dpd_id = dpdId
    if (useKta) {
      const dTerbit = parseDateOnly(terbitKta)
      const computedBerlaku = berlakuSampai || (dTerbit ? toIsoDate(addYears(dTerbit, 4)) : '')
      if (terbitKta) patch.tanggal_terbit_kta = terbitKta
      if (computedBerlaku) patch.berlaku_sampai = computedBerlaku
    }

    setBusy(true)
    const { error } = await supabase.from('anggota').update(patch).in('id', selectedIds)
    setBusy(false)
    if (error) {
      toast.error(`Gagal menyimpan edit massal: ${error.message}`)
      return
    }
    toast.success(`${selectedIds.length} data anggota berhasil diperbarui sekaligus.`)
    onSaved()
  }

  const cardCls = (enabled: boolean) =>
    `rounded-xl border p-3.5 transition ${
      enabled
        ? 'border-[#0D6E62] bg-teal-50/40 dark:border-[#2DD4BF]/50 dark:bg-teal-500/10'
        : 'border-slate-200 bg-slate-50/50 dark:border-[#1F3834] dark:bg-[#0D1917]/50'
    }`

  return (
    <Modal
      title={`Edit Massal (${selectedIds.length} Anggota Terpilih)`}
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
          <button
            type="submit"
            form="bulk-edit-form"
            disabled={busy || activeFieldCount === 0}
            className="btn-primary"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Simpan ke {selectedIds.length} Anggota
          </button>
        </>
      }
    >
      <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
        Centang hanya kolom yang ingin Anda ubah secara seragam. Kolom yang tidak dicentang tidak akan diubah.
      </p>

      <form id="bulk-edit-form" onSubmit={(e) => void onSubmit(e)} className="space-y-3">
        {/* 1. Status Keanggotaan */}
        <div className={cardCls(useStatus)}>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              checked={useStatus}
              onChange={(e) => setUseStatus(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0D6E62]"
            />
            Status Keanggotaan
          </label>
          {useStatus && (
            <div className="mt-3">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StatusKeanggotaan)}
                className="input-base"
              >
                {STATUS_KEANGGOTAAN.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* 2. Skala Usaha */}
        <div className={cardCls(useSkala)}>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              checked={useSkala}
              onChange={(e) => setUseSkala(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0D6E62]"
            />
            Skala Usaha
          </label>
          {useSkala && (
            <div className="mt-3">
              <select
                value={skala}
                onChange={(e) => setSkala(e.target.value as SkalaUsaha)}
                className="input-base"
              >
                {SKALA_USAHA.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* 3. Wilayah DPD (khusus superadmin_dpp & admin_pusat) */}
        {canEditDpd && (
          <div className={cardCls(useDpd)}>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                checked={useDpd}
                onChange={(e) => setUseDpd(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0D6E62]"
              />
              Wilayah DPD
            </label>
            {useDpd && (
              <div className="mt-3">
                <select
                  value={dpdId}
                  onChange={(e) => setDpdId(e.target.value)}
                  className="input-base"
                >
                  <option value="">-- Pilih Wilayah DPD --</option>
                  {dpds.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* 4. Masa Berlaku KTA */}
        <div className={cardCls(useKta)}>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              checked={useKta}
              onChange={(e) => setUseKta(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0D6E62]"
            />
            Masa Berlaku KTA
          </label>
          {useKta && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tanggal Terbit KTA
                </label>
                <input
                  type="date"
                  value={terbitKta}
                  onChange={(e) => {
                    const v = e.target.value
                    setTerbitKta(v)
                    const d = parseDateOnly(v)
                    if (!berlakuTouched && d) {
                      setBerlakuSampai(toIsoDate(addYears(d, 4)))
                    }
                  }}
                  className="input-base"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Berlaku Sampai (default +4 tahun)
                </label>
                <input
                  type="date"
                  value={berlakuSampai}
                  onChange={(e) => {
                    setBerlakuTouched(true)
                    setBerlakuSampai(e.target.value)
                  }}
                  className="input-base"
                />
              </div>
            </div>
          )}
        </div>
      </form>
    </Modal>
  )
}
