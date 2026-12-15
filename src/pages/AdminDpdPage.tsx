import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Building2,
  Check,
  History,
  KeyRound,
  Loader2,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserPlus,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import AddUserModal from '../components/admin/AddUserModal'
import AuditLogPanel from '../components/admin/AuditLogPanel'
import MemberAccountsPanel from '../components/admin/MemberAccountsPanel'
import type { LinkedMemberCompany, MemberAccountRow } from '../components/admin/MemberAccountsPanel'
import ConfirmModal from '../components/members/ConfirmModal'
import { formatLastLogin } from '../lib/kta'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { logAuditActivity } from '../utils/auditLogger'
import { sanitizeUserError, verifyActiveSessionRole } from '../utils/security'
import type { Dpd, Profile, UserRole } from '../types'

interface DraftAssignment {
  role: UserRole
  dpd_id: string | null
}

const PROFILE_SELECT_TIERS = [
  'id, full_name, email, created_at, last_sign_in_at, role, dpd_id, dpd:dpd_id ( id, name )',
  'id, full_name, email, last_sign_in_at, role, dpd_id, dpd:dpd_id ( id, name )',
  'id, full_name, role, dpd_id, dpd:dpd_id ( id, name )',
] as const

async function fetchProfiles(): Promise<{ data: unknown[] | null; error: { message: string } | null }> {
  let lastError: { message: string } | null = null
  for (const cols of PROFILE_SELECT_TIERS) {
    const res = await supabase.from('profiles').select(cols).order('full_name')
    if (!res.error) return { data: (res.data as unknown[] | null) ?? [], error: null }
    lastError = res.error
  }
  return { data: null, error: lastError }
}

async function fetchLinkedMemberCompanies(): Promise<LinkedMemberCompany[]> {
  const { data, error } = await supabase
    .from('anggota')
    .select('id, user_id, nomor_anggota, nama_perusahaan, badan_usaha, email_utama, nama_pic, dpd_id, created_at')
    .not('user_id', 'is', null)
    .order('nama_perusahaan')
  if (error || !data) return []
  return data as unknown as LinkedMemberCompany[]
}

function isStaffRoleValue(role?: string | null): boolean {
  const r = (role ?? '').toLowerCase()
  return (
    r === 'superadmin_dpp' ||
    r === 'admin_pusat' ||
    r === 'admin_dpd' ||
    r.startsWith('superadmin') ||
    r.startsWith('admin_')
  )
}

export default function AdminDpdPage() {
  const { user } = useAuth()
  const toast = useToast()

  const [profiles, setProfiles] = useState<Profile[]>([])
  const [memberAccounts, setMemberAccounts] = useState<MemberAccountRow[]>([])
  const [dpds, setDpds] = useState<Dpd[]>([])
  const [drafts, setDrafts] = useState<Record<string, DraftAssignment>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('')
  const [addOpen, setAddOpen] = useState(false)
  const [resetTarget, setResetTarget] = useState<Profile | null>(null)
  const [resetting, setResetting] = useState(false)
  const [activeTab, setActiveTab] = useState<'users' | 'members' | 'audit'>('users')

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const [profRes, dpdRes, linkedCompanies] = await Promise.all([
          fetchProfiles(),
          supabase.from('dpd').select('id, name').order('name'),
          fetchLinkedMemberCompanies(),
        ])
        if (profRes.error) throw profRes.error
        if (dpdRes.error) throw dpdRes.error

        const dpdList = (dpdRes.data ?? []) as Dpd[]
        const dpdNameById = new Map(dpdList.map((d) => [d.id, d.name]))

        const allProfiles = (profRes.data ?? []).map((raw) => {
          const row = raw as unknown as Omit<Profile, 'dpd'> & { dpd: Dpd | Dpd[] | null }
          const dpd = Array.isArray(row.dpd) ? (row.dpd[0] ?? null) : row.dpd
          return { ...row, dpd }
        })

        const companyByUserId = new Map<string, LinkedMemberCompany>()
        for (const c of linkedCompanies) {
          if (c.user_id) companyByUserId.set(c.user_id, c)
        }

        // Tab 1: Daftar Akun Admin hanya menampilkan pengurus (superadmin_*, admin_pusat, admin_dpd)
        const adminOnly = allProfiles.filter((p) => isStaffRoleValue(p.role))

        // Tab 2: Akun Anggota (role member/anggota ATAU user yang tertaut di anggota.user_id)
        const seenMemberIds = new Set<string>()
        const memberRows: MemberAccountRow[] = []

        for (const p of allProfiles) {
          const roleLower = (p.role ?? '').toLowerCase()
          const linked = companyByUserId.get(p.id) ?? null
          const isMemberAccount =
            roleLower === 'member' || roleLower === 'anggota' || (!isStaffRoleValue(p.role) && Boolean(linked))

          if (isMemberAccount) {
            seenMemberIds.add(p.id)
            const resolvedDpdId = linked?.dpd_id ?? p.dpd_id ?? null
            memberRows.push({
              userId: p.id,
              fullName: p.full_name || linked?.nama_pic || 'PIC Perusahaan',
              email: p.email ?? linked?.email_utama ?? null,
              role: p.role,
              dpdId: resolvedDpdId,
              dpdName:
                (resolvedDpdId ? dpdNameById.get(resolvedDpdId) : null) ??
                p.dpd?.name ??
                '-',
              createdAt: p.created_at ?? linked?.created_at ?? null,
              lastSignInAt: p.last_sign_in_at ?? null,
              company: linked,
            })
          }
        }

        // Sertakan juga perusahaan yang tertaut ke user_id namun profilenya belum ada di profiles
        for (const c of linkedCompanies) {
          if (!c.user_id || seenMemberIds.has(c.user_id)) continue
          seenMemberIds.add(c.user_id)
          memberRows.push({
            userId: c.user_id,
            fullName: c.nama_pic || 'PIC Perusahaan',
            email: c.email_utama ?? null,
            role: 'member',
            dpdId: c.dpd_id,
            dpdName: dpdNameById.get(c.dpd_id) ?? '-',
            createdAt: c.created_at ?? null,
            lastSignInAt: null,
            company: c,
          })
        }

        memberRows.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id', { sensitivity: 'base' }))

        setProfiles(adminOnly)
        setMemberAccounts(memberRows)
        setDpds(dpdList)
        setDrafts({})
      } catch (e) {
        toast.error(`Gagal memuat data akun: ${sanitizeUserError(e)}`)
      } finally {
        setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    void loadData(false)
  }, [loadData])

  const dpdMap = useMemo(() => new Map(dpds.map((d) => [d.id, d.name])), [dpds])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return profiles.filter((p) => {
      if (roleFilter && p.role !== roleFilter) return false
      if (!q) return true
      const dpdLabel = p.dpd?.name ?? (p.dpd_id ? dpdMap.get(p.dpd_id) ?? '' : '')
      return (
        p.full_name.toLowerCase().includes(q) ||
        dpdLabel.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      )
    })
  }, [profiles, roleFilter, search, dpdMap])

  const getDraft = (p: Profile): DraftAssignment =>
    drafts[p.id] ?? { role: p.role, dpd_id: p.dpd_id }

  const isDirty = (p: Profile): boolean => {
    const d = drafts[p.id]
    if (!d) return false
    return d.role !== p.role || (d.dpd_id ?? null) !== (p.dpd_id ?? null)
  }

  const updateDraft = (p: Profile, patch: Partial<DraftAssignment>) => {
    setDrafts((prev) => {
      const current = prev[p.id] ?? { role: p.role, dpd_id: p.dpd_id }
      const next: DraftAssignment = { ...current, ...patch }
      // Role tingkat nasional (superadmin_dpp / admin_pusat) selalu dpd_id = null
      if (patch.role && patch.role !== 'admin_dpd') {
        next.dpd_id = null
      }
      return { ...prev, [p.id]: next }
    })
  }

  const revertDraft = (id: string) => {
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const handleSave = async (p: Profile) => {
    const draft = getDraft(p)
    if (draft.role === 'admin_dpd' && !draft.dpd_id) {
      toast.error('Pilih wilayah DPD untuk akun dengan role Admin DPD.')
      return
    }
    setSavingId(p.id)
    try {
      const authCheck = await verifyActiveSessionRole(['superadmin_dpp'])
      if (!authCheck.ok) {
        toast.error(authCheck.message)
        return
      }
      const nextDpdId = draft.role === 'admin_dpd' ? draft.dpd_id : null
      const { error } = await supabase
        .from('profiles')
        .update({
          role: draft.role,
          dpd_id: nextDpdId,
        })
        .eq('id', p.id)

      if (error) throw error

      const assignedDpd = nextDpdId ? { id: nextDpdId, name: dpdMap.get(nextDpdId) ?? '' } : null
      setProfiles((list) =>
        list.map((item) =>
          item.id === p.id
            ? {
                ...item,
                role: draft.role,
                dpd_id: nextDpdId,
                dpd: assignedDpd,
              }
            : item,
        ),
      )
      revertDraft(p.id)
      const oldDpdName = p.dpd?.name ?? (p.dpd_id ? dpdMap.get(p.dpd_id) ?? p.dpd_id : 'Nasional (DPP)')
      const newDpdName = assignedDpd?.name ?? 'Nasional (DPP)'
      void logAuditActivity({
        module: 'Manajemen User',
        action: 'Ubah Role / Wilayah Admin',
        targetId: p.id,
        targetLabel: p.full_name,
        details: {
          email: p.email ?? '-',
          role_lama: p.role,
          role_baru: draft.role,
          wilayah_lama: oldDpdName,
          wilayah_baru: newDpdName,
        },
      })
      toast.success(`Penugasan akun "${p.full_name}" berhasil diperbarui.`)
    } catch (e) {
      toast.error(`Gagal menyimpan perubahan: ${sanitizeUserError(e)}`)
    } finally {
      setSavingId(null)
    }
  }

  const handleResetPassword = async () => {
    if (!resetTarget?.email) return
    setResetting(true)
    const authCheck = await verifyActiveSessionRole(['superadmin_dpp'])
    if (!authCheck.ok) {
      setResetting(false)
      toast.error(authCheck.message)
      setResetTarget(null)
      return
    }
    const { error } = await supabase.auth.resetPasswordForEmail(resetTarget.email, {
      redirectTo: `${window.location.origin}/pengaturan`,
    })
    setResetting(false)
    if (error) {
      toast.error(`Gagal mengirim reset password: ${sanitizeUserError(error)}`)
      return
    }
    toast.success(`Email reset password telah dikirim ke ${resetTarget.email}.`)
    void logAuditActivity({
      module: 'Manajemen User',
      action: 'Reset Password Admin',
      targetId: resetTarget.id,
      targetLabel: `${resetTarget.full_name} (${resetTarget.email})`,
      details: {
        email: resetTarget.email,
        role: resetTarget.role,
      },
    })
    setResetTarget(null)
  }

  const resetBtn = (p: Profile, compact: boolean) => (
    <button
      type="button"
      onClick={() => setResetTarget(p)}
      disabled={!p.email}
      title={p.email ? 'Kirim email reset password' : 'Email belum tersedia di tabel profiles (lihat supabase/migrations)'}
      className={
        compact
          ? 'rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800'
          : 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800'
      }
    >
      <KeyRound className="h-4 w-4" />
      {!compact && 'Reset Password'}
    </button>
  )

  const superadminCount = profiles.filter((p) => p.role === 'superadmin_dpp').length
  const adminPusatCount = profiles.filter((p) => p.role === 'admin_pusat').length
  const adminDpdCount = profiles.filter((p) => p.role === 'admin_dpd').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Manajemen Admin DPD"
          subtitle="Kelola hak akses role dan penugasan wilayah DPD untuk seluruh akun pengurus HIMKI."
        />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAddOpen(true)} className="btn-primary">
            <UserPlus className="h-4 w-4" /> Tambah User
          </button>
        </div>
      </div>

      {/* Tab Switcher: Daftar Akun Admin | Akun Anggota | Audit Log */}
      <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-[#1F3834] dark:bg-[#132421]">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'users'
              ? 'tab-accent-active shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F3834]/60 dark:hover:text-white'
          }`}
        >
          <UserCog className="h-4 w-4" />
          Daftar Akun Admin
          <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] font-bold dark:bg-white/15">
            {profiles.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('members')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'members'
              ? 'tab-accent-active shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F3834]/60 dark:hover:text-white'
          }`}
        >
          <UserCheck className="h-4 w-4" />
          Akun Anggota ({memberAccounts.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'audit'
              ? 'tab-accent-active shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F3834]/60 dark:hover:text-white'
          }`}
        >
          <History className="h-4 w-4" />
          Audit Log
        </button>
      </div>

      {activeTab === 'audit' ? (
        <AuditLogPanel />
      ) : activeTab === 'members' ? (
        <MemberAccountsPanel
          accounts={memberAccounts}
          dpds={dpds}
          loading={loading}
          onChanged={() => void loadData(true)}
        />
      ) : (
        <>
          {/* Ringkasan Singkat */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card flex items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy dark:bg-navy-500/20 dark:text-navy-100">
            <UserCog className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Akun Admin</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">{profiles.length}</div>
          </div>
        </div>
        <div className="card flex items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-600 dark:bg-gold/15 dark:text-gold">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Superadmin IT</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">{superadminCount}</div>
          </div>
        </div>
        <div className="card flex items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Admin Sekretariat DPP</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">{adminPusatCount}</div>
          </div>
        </div>
        <div className="card flex items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Admin DPD</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">{adminDpdCount}</div>
          </div>
        </div>
      </div>

      {/* Filter & Pencarian */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama admin, nama DPD, atau User ID…"
            className="input-base pl-10"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter Role"
          className="input-base sm:w-56"
        >
          <option value="">Semua Role</option>
          <option value="superadmin_dpp">Superadmin IT</option>
          <option value="admin_pusat">Admin Sekretariat DPP</option>
          <option value="admin_dpd">Admin DPD</option>
        </select>
      </div>

      {/* Daftar Admin */}
      {loading ? (
        <div className="card flex items-center justify-center p-12">
          <Loader2 className="h-6 w-6 animate-spin text-gold" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Tidak ada akun admin yang sesuai dengan pencarian.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Pengurus</th>
                  <th className="px-4 py-3">Role Akses</th>
                  <th className="px-4 py-3">Penugasan DPD</th>
                  <th className="px-4 py-3">Terakhir Login</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((p) => {
                  const isSelf = p.id === user?.id
                  const draft = getDraft(p)
                  const dirty = isDirty(p)
                  const saving = savingId === p.id
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white dark:bg-gold dark:text-navy-900">
                            {p.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                              <span>{p.full_name}</span>
                              {isSelf && (
                                <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-semibold text-gold-700 dark:bg-gold/20 dark:text-gold-200">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-slate-400">
                              UID: {p.id.slice(0, 8)}…
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role untuk ${p.full_name}`}
                          value={draft.role}
                          disabled={isSelf || saving}
                          title={isSelf ? 'Tidak dapat mengubah role akun sendiri' : undefined}
                          onChange={(e) => updateDraft(p, { role: e.target.value as UserRole })}
                          className="input-base max-w-[210px] py-2 text-xs disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <option value="superadmin_dpp">Superadmin IT</option>
                          <option value="admin_pusat">Admin Sekretariat DPP</option>
                          <option value="admin_dpd">Admin DPD</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        {draft.role !== 'admin_dpd' ? (
                          <span className="inline-flex items-center rounded-full bg-gold-50 px-2.5 py-1 text-xs font-medium text-gold-700 dark:bg-gold/15 dark:text-gold-200">
                            Semua Wilayah (Nasional)
                          </span>
                        ) : (
                          <select
                            aria-label={`DPD untuk ${p.full_name}`}
                            value={draft.dpd_id ?? ''}
                            disabled={saving}
                            onChange={(e) => updateDraft(p, { dpd_id: e.target.value || null })}
                            className="input-base max-w-[240px] py-2 text-xs"
                          >
                            <option value="">-- Pilih Wilayah DPD --</option>
                            {dpds.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {formatLastLogin(p.last_sign_in_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {resetBtn(p, false)}
                          {dirty && (
                            <button
                              type="button"
                              onClick={() => revertDraft(p.id)}
                              disabled={saving}
                              title="Batalkan perubahan"
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!dirty || saving}
                            onClick={() => void handleSave(p)}
                            className="btn-primary px-3 py-1.5 text-xs"
                          >
                            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            Simpan
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((p) => {
              const isSelf = p.id === user?.id
              const draft = getDraft(p)
              const dirty = isDirty(p)
              const saving = savingId === p.id
              return (
                <div key={p.id} className="card space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white dark:bg-gold dark:text-navy-900">
                      {p.full_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-semibold">
                        <span className="truncate">{p.full_name}</span>
                        {isSelf && (
                          <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-semibold text-gold-700 dark:bg-gold/20 dark:text-gold-200">
                            Anda
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">UID: {p.id.slice(0, 8)}…</div>
                      <div className="text-[11px] text-slate-500">Login terakhir: {formatLastLogin(p.last_sign_in_at)}</div>
                    </div>
                  </div>
                  <div className="grid gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">Role Akses</label>
                      <select
                        value={draft.role}
                        disabled={isSelf || saving}
                        onChange={(e) => updateDraft(p, { role: e.target.value as UserRole })}
                        className="input-base py-2 text-xs disabled:opacity-60"
                      >
                        <option value="superadmin_dpp">Superadmin IT</option>
                        <option value="admin_pusat">Admin Sekretariat DPP</option>
                        <option value="admin_dpd">Admin DPD</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">Penugasan DPD</label>
                      {draft.role !== 'admin_dpd' ? (
                        <div className="rounded-lg bg-gold-50 px-3 py-2 text-xs font-medium text-gold-700 dark:bg-gold/15 dark:text-gold-200">
                          Semua Wilayah (Nasional)
                        </div>
                      ) : (
                        <select
                          value={draft.dpd_id ?? ''}
                          disabled={saving}
                          onChange={(e) => updateDraft(p, { dpd_id: e.target.value || null })}
                          className="input-base py-2 text-xs"
                        >
                          <option value="">-- Pilih Wilayah DPD --</option>
                          {dpds.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    {resetBtn(p, false)}
                    {dirty && (
                      <button
                        type="button"
                        onClick={() => revertDraft(p.id)}
                        disabled={saving}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Batal
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!dirty || saving}
                      onClick={() => void handleSave(p)}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      Simpan
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {addOpen && (
        <AddUserModal
          dpds={dpds}
          onClose={() => setAddOpen(false)}
          onCreated={() => {
            setAddOpen(false)
            // beri waktu trigger database mengisi tabel profiles
            setTimeout(() => void loadData(true), 800)
          }}
        />
      )}
      {resetTarget && (
        <ConfirmModal
          title="Reset Password"
          message={`Kirim email reset password ke ${resetTarget.email ?? ''} (${resetTarget.full_name})? Pengguna akan menerima tautan untuk membuat password baru.`}
          confirmLabel="Kirim Email Reset"
          busy={resetting}
          onConfirm={() => void handleResetPassword()}
          onClose={() => setResetTarget(null)}
        />
      )}

      {/* Panduan Menambah User Baru di Supabase Auth Dashboard */}
      <div className="card border-navy-100 bg-navy-50/40 p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy text-white dark:bg-gold dark:text-navy-900">
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="space-y-2 text-sm">
            <h2 className="font-bold text-navy dark:text-white">
              Panduan Menambah Akun Admin Baru via Supabase Auth Dashboard
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Demi keamanan, aplikasi ini tidak menyediakan pendaftaran publik. Pembuatan akun baru dilakukan langsung oleh DPP melalui Supabase Dashboard:
            </p>
            <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <li>
                Masuk ke <strong>Supabase Dashboard</strong> proyek HIMKI, lalu buka menu{' '}
                <code className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold dark:bg-slate-800">
                  Authentication → Users
                </code>
                .
              </li>
              <li>
                Klik tombol <strong>Add user → Create new user</strong>, masukkan email resmi pengurus beserta password sementara, dan pastikan opsi <strong>Auto Confirm User</strong> aktif.
              </li>
              <li>
                Salin <strong>User UID</strong> yang terbuat. Bila belum otomatis terisi oleh <em>trigger</em> database, buka{' '}
                <code className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold dark:bg-slate-800">
                  Table Editor → profiles
                </code>{' '}
                lalu tambahkan baris dengan <code className="font-mono">id</code> = User UID, isi <code className="font-mono">full_name</code>, <code className="font-mono">role</code> (<code className="font-mono">admin_dpd</code> / <code className="font-mono">admin_pusat</code> / <code className="font-mono">superadmin_dpp</code>), dan <code className="font-mono">dpd_id</code> (kosongkan untuk <code className="font-mono">admin_pusat</code> &amp; <code className="font-mono">superadmin_dpp</code>).
              </li>
              <li>
                Muat ulang halaman browser (<code>F5</code>) untuk memverifikasi atau mengubah penugasan DPD kapan saja. Pengurus baru dapat mengganti password sementaranya melalui menu <strong>Pengaturan Akun</strong>.
              </li>
            </ol>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  )
}
