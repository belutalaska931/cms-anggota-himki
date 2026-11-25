import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
  User,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { supabase } from '../lib/supabase'
import { compressAvatarImage, formatFileSize } from '../lib/imageCompress'
import type { CompressedLogoResult } from '../lib/imageCompress'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { ROLE_LABELS } from '../types'

const AVATAR_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}
const MAX_AVATAR_SOURCE = 10 * 1024 * 1024

interface Props {
  initialTab?: 'profil' | 'keamanan'
}

export default function ProfilePage({ initialTab = 'profil' }: Props) {
  const { user, profile, updateLocalProfile } = useAuth()
  const toast = useToast()

  const [tab, setTab] = useState<'profil' | 'keamanan'>(initialTab)
  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  // State foto profil
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [avatarInfo, setAvatarInfo] = useState<CompressedLogoResult | null>(null)
  const [compressing, setCompressing] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [avatarImgFailed, setAvatarImgFailed] = useState(false)

  // State nama lengkap
  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [savingName, setSavingName] = useState(false)

  useEffect(() => {
    setFullName(profile?.full_name ?? '')
  }, [profile?.full_name])

  useEffect(() => {
    setAvatarImgFailed(false)
  }, [profile?.avatar_url])

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview)
    }
  }, [avatarPreview])

  // State ganti password
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [savingPw, setSavingPw] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const handleSelectAvatar = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    if (!file) return
    if (!AVATAR_TYPES[file.type]) {
      toast.error('Foto profil harus berformat JPG, PNG, atau WebP.')
      return
    }
    if (file.size > MAX_AVATAR_SOURCE) {
      toast.error('Ukuran file gambar terlalu besar (maks 10 MB sebelum kompresi).')
      return
    }
    setCompressing(true)
    try {
      const compressed = await compressAvatarImage(file, 256, 0.85)
      if (avatarPreview) URL.revokeObjectURL(avatarPreview)
      setAvatarInfo(compressed)
      setAvatarPreview(URL.createObjectURL(compressed.file))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengompres foto profil.')
    } finally {
      setCompressing(false)
    }
  }

  const handleUploadAvatar = async () => {
    if (!user || !avatarInfo) return
    setUploadingAvatar(true)
    const ext = AVATAR_TYPES[avatarInfo.file.type] ?? 'webp'
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`
    try {
      const { error: uploadErr } = await supabase.storage
        .from('himki-avatars')
        .upload(path, avatarInfo.file, { contentType: avatarInfo.file.type, upsert: true })
      if (uploadErr) throw new Error(`Upload foto gagal: ${uploadErr.message}`)

      const publicUrl = supabase.storage.from('himki-avatars').getPublicUrl(path).data.publicUrl
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id)
      if (updateErr) {
        await supabase.storage.from('himki-avatars').remove([path])
        throw new Error(`Gagal menyimpan URL foto: ${updateErr.message}`)
      }

      // Hapus foto lama di bucket himki-avatars (best effort)
      const oldUrl = profile?.avatar_url
      if (oldUrl) {
        const marker = '/himki-avatars/'
        const idx = oldUrl.indexOf(marker)
        if (idx >= 0) {
          await supabase.storage.from('himki-avatars').remove([oldUrl.slice(idx + marker.length)])
        }
      }

      updateLocalProfile({ avatar_url: publicUrl })
      setAvatarInfo(null)
      if (avatarPreview) URL.revokeObjectURL(avatarPreview)
      setAvatarPreview(null)
      toast.success('Foto profil berhasil diperbarui.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui foto profil.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    const trimmed = fullName.trim()
    if (trimmed.length < 2) {
      toast.error('Nama lengkap minimal 2 karakter.')
      return
    }
    setSavingName(true)
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: trimmed })
      .eq('id', user.id)
    setSavingName(false)
    if (error) {
      toast.error(`Gagal memperbarui nama: ${error.message}`)
      return
    }
    updateLocalProfile({ full_name: trimmed })
    toast.success('Nama lengkap berhasil diperbarui.')
  }

  const handleSavePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPwMsg(null)
    if (password.length < 8) {
      setPwMsg({ type: 'err', text: 'Password baru minimal 8 karakter.' })
      return
    }
    if (password !== confirm) {
      setPwMsg({ type: 'err', text: 'Konfirmasi password baru tidak cocok.' })
      return
    }
    setSavingPw(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSavingPw(false)
    if (error) {
      setPwMsg({ type: 'err', text: error.message })
      toast.error(`Gagal mengubah password: ${error.message}`)
      return
    }
    setPassword('')
    setConfirm('')
    setPwMsg({ type: 'ok', text: 'Password berhasil diperbarui.' })
    toast.success('Password berhasil diperbarui.')
  }

  const roleText = profile ? ROLE_LABELS[profile.role] : '-'
  const displayedAvatar = avatarPreview || (!avatarImgFailed ? profile?.avatar_url : null)

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={tab === 'profil' ? 'Profil Saya' : 'Pengaturan Akun'}
        subtitle="Kelola foto profil, informasi akun, dan keamanan kata sandi Anda."
      />

      {/* Tab Switcher */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-[#1F3834] dark:bg-[#132421]">
        <button
          type="button"
          onClick={() => setTab('profil')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'profil'
              ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          <User className="h-4 w-4" />
          Profil Saya
        </button>
        <button
          type="button"
          onClick={() => setTab('keamanan')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'keamanan'
              ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          <KeyRound className="h-4 w-4" />
          Keamanan &amp; Password
        </button>
      </div>

      {tab === 'profil' ? (
        <div className="space-y-6">
          {/* Kartu Foto Profil */}
          <div className="card p-6">
            <h2 className="text-base font-bold text-navy dark:text-white">Foto Profil</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Format JPG, PNG, atau WebP. Gambar otomatis dipotong kotak (256×256px) dan dikompres di bawah 40 KB.
            </p>

            <div className="mt-5 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <div className="relative shrink-0">
                {displayedAvatar ? (
                  <img
                    src={displayedAvatar}
                    alt={profile?.full_name ?? 'Foto Profil'}
                    onError={() => setAvatarImgFailed(true)}
                    className="h-24 w-24 rounded-full object-cover ring-4 ring-[#0D6E62]/15 dark:ring-[#2DD4BF]/20"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#0D6E62] text-3xl font-bold text-white ring-4 ring-[#0D6E62]/15 dark:bg-[#D4A338] dark:text-[#08473F]">
                    {profile?.full_name?.charAt(0).toUpperCase() ?? '?'}
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200 dark:hover:bg-[#1F3834]">
                    <Camera className="h-4 w-4 text-[#0D6E62] dark:text-[#2DD4BF]" />
                    Pilih Foto Baru
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleSelectAvatar(e)}
                      disabled={compressing || uploadingAvatar}
                      className="hidden"
                    />
                  </label>

                  {avatarInfo && (
                    <button
                      type="button"
                      onClick={() => void handleUploadAvatar()}
                      disabled={uploadingAvatar}
                      className="btn-primary py-2"
                    >
                      {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Simpan Foto
                    </button>
                  )}
                </div>

                {compressing && (
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" /> Memproses &amp; mengompres foto profil…
                  </p>
                )}

                {avatarInfo && (
                  <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    Siap diunggah: {formatFileSize(avatarInfo.originalSize)} →{' '}
                    <strong>{formatFileSize(avatarInfo.compressedSize)}</strong> ({avatarInfo.width}×{avatarInfo.height}px)
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Kartu Informasi & Edit Nama Lengkap */}
          <form onSubmit={(e) => void handleSaveName(e)} className="card space-y-4 p-6">
            <h2 className="text-base font-bold text-navy dark:text-white">Informasi Akun</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="profile-fullname" className="mb-1.5 block text-sm font-medium">
                  Nama Lengkap
                </label>
                <input
                  id="profile-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-base"
                  placeholder="Nama lengkap pengurus"
                />
              </div>

              <div>
                <div className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">Email Login</div>
                <div className="rounded-lg border border-slate-200 bg-[#F7F8F6] px-3 py-2.5 text-sm text-slate-700 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300">
                  {user?.email ?? '-'}
                </div>
              </div>

              <div>
                <div className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">Peran &amp; Wilayah</div>
                <div className="rounded-lg border border-slate-200 bg-[#F7F8F6] px-3 py-2.5 text-sm font-medium text-slate-700 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-300">
                  {roleText}
                  {profile?.role === 'admin_dpd' && profile.dpd?.name ? ` · ${profile.dpd.name}` : ''}
                </div>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={savingName || fullName.trim() === (profile?.full_name ?? '')}
                className="btn-primary"
              >
                {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Simpan Perubahan Nama
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Tab Keamanan / Ganti Password */
        <form onSubmit={(e) => void handleSavePassword(e)} className="card space-y-4 p-6">
          <div>
            <h2 className="text-base font-bold text-navy dark:text-white">Ubah Password</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Gunakan minimal 8 karakter kombinasi huruf dan angka untuk menjaga keamanan akun Anda.
            </p>
          </div>

          {pwMsg && (
            <div
              role="alert"
              className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                pwMsg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300'
              }`}
            >
              {pwMsg.type === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{pwMsg.text}</span>
            </div>
          )}

          <div>
            <label htmlFor="np" className="mb-1.5 block text-sm font-medium">
              Password Baru
            </label>
            <div className="relative">
              <input
                id="np"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-base pr-10"
                placeholder="Minimal 8 karakter"
                required
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label="Tampilkan password"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="cp" className="mb-1.5 block text-sm font-medium">
              Konfirmasi Password Baru
            </label>
            <input
              id="cp"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="input-base"
              placeholder="Ulangi password baru"
              required
            />
          </div>

          <div className="pt-1">
            <button type="submit" disabled={savingPw} className="btn-primary">
              {savingPw && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Password Baru
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
