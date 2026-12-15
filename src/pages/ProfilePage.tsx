import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  DatabaseBackup,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Moon,
  Palette,
  Save,
  Sun,
  SunMoon,
  User,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import BackupRestorePanel from '../components/profile/BackupRestorePanel'
import { supabase } from '../lib/supabase'
import { isSuperadminRole } from '../lib/backupRestore'
import { compressAvatarImage, formatFileSize } from '../lib/imageCompress'
import type { CompressedLogoResult } from '../lib/imageCompress'
import { useAuth } from '../context/AuthContext'
import { ACCENT_THEMES, useTheme } from '../context/ThemeContext'
import type { ThemeMode } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { ROLE_LABELS } from '../types'
import { logAuditActivity } from '../utils/auditLogger'
import { sanitizeUserError } from '../utils/security'

const AVATAR_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}
const MAX_AVATAR_SOURCE = 10 * 1024 * 1024

type ProfileTab = 'profil' | 'tampilan' | 'keamanan' | 'backup'

interface Props {
  initialTab?: 'profil' | 'keamanan' | 'tampilan'
}

const MODE_OPTIONS: {
  id: ThemeMode
  label: string
  desc: string
  icon: typeof Sun
}[] = [
  {
    id: 'light',
    label: 'Terang',
    desc: 'Latar bersih dan cerah, cocok untuk ruangan terang di siang hari.',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Gelap',
    desc: 'Nyaman di mata saat bekerja malam hari atau dalam ruangan redup.',
    icon: Moon,
  },
  {
    id: 'auto',
    label: 'Otomatis (Ikuti Jam)',
    desc: 'Otomatis Terang pukul 06.00–17.59 dan Gelap pukul 18.00–05.59.',
    icon: SunMoon,
  },
]

export default function ProfilePage({ initialTab = 'profil' }: Props) {
  const { user, profile, updateLocalProfile } = useAuth()
  const { themeMode, isDark, setThemeMode, accentTheme, accentPalette, setAccentTheme } = useTheme()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const isSuperadmin = isSuperadminRole(profile?.role)
  const isMember = profile?.role === 'member'

  const resolveInitialTab = (): ProfileTab => {
    const q = searchParams.get('tab')
    if (q === 'tampilan' || q === 'keamanan' || q === 'profil') return q
    if (q === 'backup' && isSuperadmin) return 'backup'
    return initialTab
  }

  const [tab, setTab] = useState<ProfileTab>(resolveInitialTab)

  useEffect(() => {
    const q = searchParams.get('tab')
    if (q === 'tampilan' || q === 'keamanan' || q === 'profil') {
      setTab(q)
    } else if (q === 'backup' && isSuperadmin) {
      setTab('backup')
    } else {
      setTab(initialTab)
    }
  }, [initialTab, searchParams, isSuperadmin])

  useEffect(() => {
    if (tab === 'backup' && !isSuperadmin) {
      setTab('profil')
    }
  }, [tab, isSuperadmin])

  const selectTab = (next: ProfileTab) => {
    if (next === 'backup' && !isSuperadmin) return
    setTab(next)
    if (searchParams.has('tab')) {
      const updated = new URLSearchParams(searchParams)
      updated.set('tab', next)
      setSearchParams(updated, { replace: true })
    }
  }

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
      const safeMsg = sanitizeUserError(error, 'Gagal mengubah password. Silakan coba lagi.')
      setPwMsg({ type: 'err', text: safeMsg })
      toast.error(safeMsg)
      return
    }
    void logAuditActivity({
      module: profile?.role === 'member' ? 'Portal Mandiri Anggota' : 'Manajemen User',
      action: 'Ubah Password Akun',
      targetId: user?.id,
      targetLabel: `${profile?.full_name ?? 'User'} (${user?.email ?? '-'})`,
      details: {
        role: profile?.role ?? null,
        sumber: profile?.role === 'member' ? 'Portal Mandiri Anggota' : 'Halaman Profil & Pengaturan',
      },
    })
    setPassword('')
    setConfirm('')
    setPwMsg({ type: 'ok', text: 'Password berhasil diperbarui.' })
    toast.success('Password berhasil diperbarui.')
  }

  const roleText = profile ? ROLE_LABELS[profile.role] : '-'
  const displayedAvatar = avatarPreview || (!avatarImgFailed ? profile?.avatar_url : null)

  const headerTitle = isMember
    ? 'Pengaturan Akun'
    : tab === 'profil'
      ? 'Profil Saya'
      : tab === 'tampilan'
        ? 'Pengaturan Tampilan'
        : tab === 'backup'
          ? 'Backup & Restore Data'
          : 'Keamanan & Password'

  const headerSubtitle = isMember
    ? 'Kelola ringkasan akun, mode Terang/Gelap, pilihan 5 tema warna aksen, serta keamanan kata sandi Anda dalam satu halaman.'
    : tab === 'tampilan'
      ? 'Sesuaikan mode Terang/Gelap serta tema warna aksen portal sesuai kenyamanan kerja Anda.'
      : tab === 'backup'
        ? 'Cadangkan dan pulihkan seluruh database utama CMS Anggota HIMKI secara aman.'
        : 'Kelola foto profil, informasi akun, tampilan portal, dan keamanan kata sandi Anda.'

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={headerTitle} subtitle={headerSubtitle} />

      {/* Tab Switcher (khusus Pengurus; Anggota melihat halaman terpadu) */}
      {!isMember && (
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-[#1F3834] dark:bg-[#132421]">
          <button
            type="button"
            onClick={() => selectTab('profil')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'profil'
                ? 'tab-accent-active shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F3834]/60 dark:hover:text-white'
            }`}
          >
            <User className="h-4 w-4" />
            Profil Saya
          </button>

          <button
            type="button"
            onClick={() => selectTab('tampilan')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'tampilan'
                ? 'tab-accent-active shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F3834]/60 dark:hover:text-white'
            }`}
          >
            <Palette className="h-4 w-4" />
            Tampilan
          </button>

          <button
            type="button"
            onClick={() => selectTab('keamanan')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'keamanan'
                ? 'tab-accent-active shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F3834]/60 dark:hover:text-white'
            }`}
          >
            <KeyRound className="h-4 w-4" />
            Keamanan &amp; Password
          </button>

          {isSuperadmin && (
            <button
              type="button"
              onClick={() => selectTab('backup')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                tab === 'backup'
                  ? 'tab-accent-active shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F3834]/60 dark:hover:text-white'
              }`}
            >
              <DatabaseBackup className="h-4 w-4" />
              Backup &amp; Restore
            </button>
          )}
        </div>
      )}

      {/* TAB 1: PROFIL SAYA / RINGKASAN AKUN */}
      {(tab === 'profil' || isMember) && (
        <div className="space-y-6">
          {/* Kartu Foto Profil */}
          <div className="card p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Foto Profil</h2>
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
                    className="h-24 w-24 rounded-full object-cover ring-4 ring-slate-200 dark:ring-[#1F3834]"
                  />
                ) : (
                  <div
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-on-primary)',
                    }}
                    className="flex h-24 w-24 items-center justify-center rounded-full text-3xl font-bold ring-4 ring-slate-200/70 dark:ring-[#1F3834]"
                  >
                    {profile?.full_name?.charAt(0).toUpperCase() ?? '?'}
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200 dark:hover:bg-[#1F3834]">
                    <Camera className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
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
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Informasi Akun</h2>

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
                  placeholder="Nama lengkap Anda"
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
                  {(profile?.role === 'admin_dpd' || profile?.role === 'member') && profile.dpd?.name
                    ? ` · ${profile.dpd.name}`
                    : ''}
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
      )}

      {/* TAB 2: TAMPILAN (DARK MODE & TEMA WARNA AKSEN) */}
      {(tab === 'tampilan' || isMember) && (
        <div className="space-y-6">
          {/* Mode Tampilan: Terang / Gelap / Otomatis */}
          <div className="card space-y-4 p-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Mode Tampilan</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Pilih pencahayaan layar yang paling nyaman. Pengaturan disimpan otomatis di browser perangkat Anda.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon
                const active = themeMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setThemeMode(opt.id)}
                    aria-pressed={active}
                    className={`relative flex flex-col items-start rounded-xl border p-4 text-left transition ${
                      active
                        ? 'border-2 shadow-sm'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917]/60 dark:hover:bg-[#1F3834]/50'
                    }`}
                    style={
                      active
                        ? {
                            borderColor: 'var(--accent-primary)',
                            backgroundColor: 'var(--accent-soft)',
                          }
                        : undefined
                    }
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--accent-primary)',
                                color: 'var(--accent-on-primary)',
                              }
                            : undefined
                        }
                      >
                        <Icon className={`h-5 w-5 ${active ? '' : 'text-slate-500 dark:text-slate-400'}`} />
                      </div>
                      {active && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--accent-on-primary)',
                          }}
                        >
                          <Check className="h-3 w-3" /> Aktif
                        </span>
                      )}
                    </div>
                    <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                      {opt.label}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {opt.desc}
                    </p>
                  </button>
                )
              })}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Status aktif saat ini:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {isDark ? 'Mode Gelap' : 'Mode Terang'}
              </strong>
              {themeMode === 'auto' ? ' (mengikuti jam lokal: Terang 06.00–17.59, Gelap 18.00–05.59)' : ''}.
            </p>
          </div>

          {/* Tema Warna Aksen */}
          <div className="card space-y-4 p-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Tema Warna Aksen</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Pilih palet warna utama untuk tombol aksi, menu aktif di sidebar, garis fokus input, dan lencana. Perubahan langsung diterapkan di seluruh aplikasi.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ACCENT_THEMES.map((palette) => {
                const selected = accentTheme === palette.id
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => {
                      setAccentTheme(palette.id)
                      toast.success(`Tema warna "${palette.name}" diterapkan.`)
                    }}
                    aria-pressed={selected}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                      selected
                        ? 'border-2 shadow-sm'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#0D1917]/60 dark:hover:bg-[#1F3834]/50'
                    }`}
                    style={
                      selected
                        ? {
                            borderColor: palette.swatch,
                            backgroundColor: isDark ? palette.darkSoft : palette.soft,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ring-2 ring-black/10 dark:ring-white/15"
                      style={{ backgroundColor: palette.swatch }}
                    >
                      {selected && <Check className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {palette.name}
                        </span>
                        <code className="text-[10px] font-mono text-slate-400">
                          {palette.swatch}
                        </code>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {palette.description}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Pratinjau Langsung */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F7F8F6] px-4 py-3 dark:border-[#1F3834] dark:bg-[#0D1917]">
              <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <span className="badge-accent rounded-full px-2.5 py-1 text-[11px] font-bold">
                  Tema Aktif: {accentPalette.name}
                </span>
                <span>Warna tombol utama &amp; sidebar sudah diperbarui secara langsung.</span>
              </div>
              <span className="btn-primary pointer-events-none px-3 py-1.5 text-xs">
                Contoh Tombol Utama
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: KEAMANAN & PASSWORD */}
      {(tab === 'keamanan' || isMember) && (
        <form onSubmit={(e) => void handleSavePassword(e)} className="card space-y-4 p-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Ubah Password</h2>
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

      {/* TAB 4: BACKUP & RESTORE (KHUSUS SUPERADMIN) */}
      {tab === 'backup' && isSuperadmin && <BackupRestorePanel />}
    </div>
  )
}
