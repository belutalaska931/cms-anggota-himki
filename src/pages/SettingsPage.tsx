import { useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import PageHeader from '../components/PageHeader'

export default function SettingsPage() {
  const { user, profile } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (password.length < 8) return setMsg({ type: 'err', text: 'Password minimal 8 karakter.' })
    if (password !== confirm) return setMsg({ type: 'err', text: 'Konfirmasi password tidak cocok.' })
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setMsg({ type: 'err', text: error.message })
    setPassword('')
    setConfirm('')
    setMsg({ type: 'ok', text: 'Password berhasil diperbarui.' })
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Pengaturan Akun" subtitle="Kelola informasi dan keamanan akun Anda." />
      <div className="card mb-6 p-5 text-sm">
        <div className="text-slate-500 dark:text-slate-400">Nama</div>
        <div className="font-medium">{profile?.full_name}</div>
        <div className="mt-3 text-slate-500 dark:text-slate-400">Email</div>
        <div className="font-medium">{user?.email}</div>
      </div>
      <form onSubmit={onSubmit} className="card space-y-4 p-5">
        <h2 className="font-semibold">Ganti Password</h2>
        {msg && (
          <div role="alert" className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
            msg.type === 'ok'
              ? 'border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/50 dark:text-green-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300'
          }`}>
            {msg.type === 'ok' ? <CheckCircle2 className="mt-0.5 h-4 w-4" /> : <AlertCircle className="mt-0.5 h-4 w-4" />}
            <span>{msg.text}</span>
          </div>
        )}
        <div>
          <label htmlFor="np" className="mb-1.5 block text-sm font-medium">Password baru</label>
          <input id="np" type="password" autoComplete="new-password" value={password}
            onChange={(e) => setPassword(e.target.value)} className="input-base" required />
        </div>
        <div>
          <label htmlFor="cp" className="mb-1.5 block text-sm font-medium">Konfirmasi password baru</label>
          <input id="cp" type="password" autoComplete="new-password" value={confirm}
            onChange={(e) => setConfirm(e.target.value)} className="input-base" required />
        </div>
        <button type="submit" disabled={busy} className="btn-primary">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Simpan Password
        </button>
      </form>
    </div>
  )
}
