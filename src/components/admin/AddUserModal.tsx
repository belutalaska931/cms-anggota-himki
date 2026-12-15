import { useState } from 'react'
import type { FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import Modal from '../Modal'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { logAuditActivity } from '../../utils/auditLogger'
import { sanitizeUserError, verifyActiveSessionRole } from '../../utils/security'
import type { Dpd, UserRole } from '../../types'

/** Ambil pesan error dari respons Edge Function (body JSON { error }), fallback ke message bawaan. */
async function extractFunctionError(error: unknown): Promise<string> {
  const ctx = (error as { context?: unknown } | null)?.context
  if (ctx instanceof Response) {
    try {
      const body = (await ctx.clone().json()) as { error?: string; message?: string }
      if (body.error || body.message) return String(body.error ?? body.message)
    } catch {
      /* body bukan JSON */
    }
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan'
}

interface Props {
  dpds: Dpd[]
  onClose: () => void
  onCreated: () => void
}

export default function AddUserModal({ dpds, onClose, onCreated }: Props) {
  const toast = useToast()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('admin_dpd')
  const [dpdId, setDpdId] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!fullName.trim()) errs.fullName = 'Nama lengkap wajib diisi'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Email tidak valid'
    if (password.length < 8) errs.password = 'Password sementara minimal 8 karakter'
    if (role === 'admin_dpd' && !dpdId) errs.dpd = 'Wilayah DPD wajib dipilih untuk Admin DPD'
    setErrors(errs)
    if (Object.keys(errs).length) return

    setBusy(true)
    try {
      const authCheck = await verifyActiveSessionRole(['superadmin_dpp'])
      if (!authCheck.ok) throw new Error(authCheck.message)
      const { data, error } = await supabase.functions.invoke('create-admin-user', {
        body: {
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          role,
          dpd_id: role === 'admin_dpd' ? dpdId : null,
        },
      })
      if (error) throw new Error(await extractFunctionError(error))
      const payloadError = (data as { error?: string } | null)?.error
      if (payloadError) throw new Error(payloadError)
      toast.success(`Akun ${fullName.trim()} berhasil dibuat.`)
      const targetDpdName =
        role === 'admin_dpd' ? dpds.find((d) => d.id === dpdId)?.name ?? dpdId : 'Nasional (DPP)'
      void logAuditActivity({
        module: 'Manajemen User',
        action: 'Buat Akun Admin Baru',
        targetLabel: `${fullName.trim()} (${email.trim()})`,
        details: {
          email: email.trim(),
          role,
          wilayah_dpd: targetDpdName,
        },
      })
      onCreated()
    } catch (err) {
      toast.error(`Gagal membuat user: ${sanitizeUserError(err)}`)
      setBusy(false)
    }
  }

  const errText = (k: string) =>
    errors[k] ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors[k]}</p> : null

  return (
    <Modal
      title="Tambah User Baru"
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">
            Batal
          </button>
          <button type="submit" form="add-user-form" disabled={busy} className="btn-primary">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Buat Akun
          </button>
        </>
      }
    >
      <form id="add-user-form" onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium">Nama Lengkap *</label>
          <input className="input-base" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          {errText('fullName')}
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium">Email *</label>
          <input type="email" autoComplete="off" className="input-base" value={email} onChange={(e) => setEmail(e.target.value)} />
          {errText('email')}
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium">Password Sementara *</label>
          <input type="text" autoComplete="new-password" className="input-base" value={password} onChange={(e) => setPassword(e.target.value)} />
          {errText('password')}
          <p className="mt-1 text-xs text-slate-500">Minta pengurus mengganti password di menu Pengaturan Akun setelah login.</p>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium">Role *</label>
          <select
            className="input-base"
            value={role}
            onChange={(e) => {
              const next = e.target.value as UserRole
              setRole(next)
              if (next !== 'admin_dpd') setDpdId('')
            }}
          >
            <option value="admin_dpd">Admin DPD Wilayah (wajib pilih wilayah DPD)</option>
            <option value="admin_pusat">Admin Sekretariat DPP (akses semua anggota 18 DPD tanpa manajemen akun)</option>
            <option value="superadmin_dpp">Superadmin IT (akses penuh sistem &amp; manajemen akun)</option>
          </select>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {role === 'admin_dpd'
              ? 'Akses khusus mengelola anggota di 1 wilayah DPD yang ditugaskan.'
              : role === 'admin_pusat'
                ? 'Cakupan nasional (18 DPD) untuk Dashboard, CRUD Anggota, KTA, dan Export, tanpa akses Manajemen Akun & Audit Log.'
                : 'Akses penuh seluruh fitur sistem termasuk Manajemen Akun Admin dan Audit Log.'}
          </p>
        </div>
        {role === 'admin_dpd' && (
          <div>
            <label className="mb-1.5 block text-sm font-medium">Wilayah DPD *</label>
            <select className="input-base" value={dpdId} onChange={(e) => setDpdId(e.target.value)}>
              <option value="">Pilih DPD…</option>
              {dpds.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            {errText('dpd')}
          </div>
        )}
      </form>
    </Modal>
  )
}
