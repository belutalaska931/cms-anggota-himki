import { useMemo, useState } from 'react'
import {
  Building2,
  Clock,
  KeyRound,
  Loader2,
  Mail,
  Search,
  Unlink,
  UserCheck,
  Users,
} from 'lucide-react'
import ConfirmModal from '../members/ConfirmModal'
import { formatCompanyName } from '../../lib/formatCompany'
import { formatLastLogin } from '../../lib/kta'
import { supabase } from '../../lib/supabase'
import { useDataCache } from '../../context/DataCacheContext'
import { useToast } from '../../context/ToastContext'
import { logAuditActivity } from '../../utils/auditLogger'
import { sanitizeUserError, verifyActiveSessionRole } from '../../utils/security'
import type { Dpd } from '../../types'

export interface LinkedMemberCompany {
  id: string
  user_id: string
  nomor_anggota: string
  nama_perusahaan: string
  badan_usaha?: string | null
  email_utama?: string | null
  nama_pic?: string | null
  dpd_id: string
  created_at?: string | null
}

export interface MemberAccountRow {
  userId: string
  fullName: string
  email: string | null
  role: string
  dpdId: string | null
  dpdName: string
  createdAt: string | null
  lastSignInAt: string | null
  company: LinkedMemberCompany | null
}

interface Props {
  accounts: MemberAccountRow[]
  dpds: Dpd[]
  loading: boolean
  onChanged: () => void
}

export default function MemberAccountsPanel({ accounts, dpds, loading, onChanged }: Props) {
  const { invalidateAndRefetch } = useDataCache()
  const toast = useToast()

  const [search, setSearch] = useState('')
  const [dpdFilter, setDpdFilter] = useState('')
  const [resetTarget, setResetTarget] = useState<MemberAccountRow | null>(null)
  const [resetting, setResetting] = useState(false)
  const [unlinkTarget, setUnlinkTarget] = useState<MemberAccountRow | null>(null)
  const [unlinking, setUnlinking] = useState(false)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return accounts.filter((a) => {
      if (dpdFilter && a.dpdId !== dpdFilter) return false
      if (!q) return true
      const companyText = a.company
        ? `${formatCompanyName(a.company.nama_perusahaan, a.company.badan_usaha ?? undefined)} ${a.company.nomor_anggota}`
        : ''
      const hay = `${a.fullName} ${a.email ?? ''} ${companyText} ${a.dpdName}`.toLowerCase()
      return hay.includes(q)
    })
  }, [accounts, search, dpdFilter])

  const linkedCount = useMemo(() => accounts.filter((a) => Boolean(a.company)).length, [accounts])
  const unlinkedCount = accounts.length - linkedCount

  const handleResetPassword = async () => {
    const targetEmail = resetTarget?.email ?? resetTarget?.company?.email_utama ?? null
    if (!resetTarget || !targetEmail) return

    setResetting(true)
    const authCheck = await verifyActiveSessionRole(['superadmin_dpp'])
    if (!authCheck.ok) {
      setResetting(false)
      toast.error(authCheck.message)
      setResetTarget(null)
      return
    }

    const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
      redirectTo: `${window.location.origin}/my-company`,
    })
    setResetting(false)
    if (error) {
      toast.error(`Gagal mengirim reset password: ${sanitizeUserError(error)}`)
      return
    }

    const companyLabel = resetTarget.company
      ? formatCompanyName(resetTarget.company.nama_perusahaan, resetTarget.company.badan_usaha ?? undefined)
      : 'Belum tertaut'

    void logAuditActivity({
      module: 'Manajemen User',
      action: 'Reset Password Akun Anggota',
      targetId: resetTarget.userId,
      targetLabel: `${resetTarget.fullName} (${targetEmail})`,
      details: {
        email: targetEmail,
        perusahaan: companyLabel,
        nomor_anggota: resetTarget.company?.nomor_anggota ?? '-',
        dpd: resetTarget.dpdName,
      },
    })
    toast.success(`Email reset password telah dikirim ke ${targetEmail}.`)
    setResetTarget(null)
  }

  const handleUnlink = async () => {
    if (!unlinkTarget?.company) return
    setUnlinking(true)
    try {
      const authCheck = await verifyActiveSessionRole(['superadmin_dpp'])
      if (!authCheck.ok) {
        toast.error(authCheck.message)
        return
      }

      const { error } = await supabase
        .from('anggota')
        .update({ user_id: null })
        .eq('id', unlinkTarget.company.id)

      if (error) {
        toast.error(`Gagal memutuskan tautan akun: ${sanitizeUserError(error)}`)
        return
      }

      const companyLabel = formatCompanyName(
        unlinkTarget.company.nama_perusahaan,
        unlinkTarget.company.badan_usaha ?? undefined,
      )

      void logAuditActivity({
        module: 'Manajemen User',
        action: 'Putuskan Tautan Akun Anggota',
        targetId: unlinkTarget.company.id,
        targetLabel: `${companyLabel} (${unlinkTarget.company.nomor_anggota})`,
        details: {
          user_id_lama: unlinkTarget.userId,
          nama_akun: unlinkTarget.fullName,
          email_akun: unlinkTarget.email ?? '-',
          dpd: unlinkTarget.dpdName,
        },
      })

      toast.success(
        `Tautan akun "${unlinkTarget.fullName}" pada ${companyLabel} berhasil diputuskan. Perusahaan kini berstatus Belum Aktivasi.`,
      )
      setUnlinkTarget(null)
      await invalidateAndRefetch()
      onChanged()
    } finally {
      setUnlinking(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Ringkasan Singkat */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3.5 p-4">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Akun Anggota</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {accounts.length.toLocaleString('id-ID')}
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Tertaut ke Perusahaan</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {linkedCount.toLocaleString('id-ID')}
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3.5 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
            <Unlink className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Belum Tertaut / Terlepas</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {unlinkedCount.toLocaleString('id-ID')}
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Pencarian */}
      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama PIC/akun, email login, nama perusahaan, nomor KTA, atau DPD…"
            className="input-base pl-10"
          />
        </div>
        <select
          value={dpdFilter}
          onChange={(e) => setDpdFilter(e.target.value)}
          aria-label="Filter DPD Akun Anggota"
          className="input-base"
        >
          <option value="">Semua Wilayah DPD</option>
          {dpds.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {/* Daftar Akun Anggota */}
      {loading ? (
        <div className="card flex items-center justify-center p-12">
          <Loader2 className="h-6 w-6 animate-spin text-gold" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {accounts.length === 0
            ? 'Belum ada akun Portal Mandiri Anggota yang terdaftar.'
            : 'Tidak ada akun anggota yang cocok dengan pencarian/filter.'}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-[#1F3834] dark:bg-[#0D1917]/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Nama PIC / Akun</th>
                  <th className="px-4 py-3">Perusahaan &amp; No. KTA</th>
                  <th className="px-4 py-3">Wilayah DPD</th>
                  <th className="px-4 py-3">Terdaftar / Login Terakhir</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1F3834]">
                {filtered.map((acc) => {
                  const displayEmail = acc.email ?? acc.company?.email_utama ?? null
                  const companyLabel = acc.company
                    ? formatCompanyName(
                        acc.company.nama_perusahaan,
                        acc.company.badan_usaha ?? undefined,
                      )
                    : null
                  return (
                    <tr
                      key={acc.userId}
                      className="transition hover:bg-slate-50 dark:hover:bg-[#1F3834]/40"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {acc.fullName}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{displayEmail ?? 'Email belum tersedia'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {acc.company && companyLabel ? (
                          <div>
                            <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              <span>{companyLabel}</span>
                            </div>
                            <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                              KTA: {acc.company.nomor_anggota}
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800/70 dark:bg-amber-500/15 dark:text-amber-300">
                            Belum Tertaut Perusahaan
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700 dark:text-slate-200">
                        {acc.dpdName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        <div>
                          Login:{' '}
                          <strong className="font-medium text-slate-800 dark:text-slate-100">
                            {acc.lastSignInAt ? formatLastLogin(acc.lastSignInAt) : 'Belum tercatat'}
                          </strong>
                        </div>
                        {acc.createdAt && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <Clock className="h-3 w-3" />
                            Daftar: {formatLastLogin(acc.createdAt)}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setResetTarget(acc)}
                            disabled={!displayEmail}
                            title={
                              displayEmail
                                ? `Kirim email reset password ke ${displayEmail}`
                                : 'Email akun belum tersedia'
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 dark:border-[#1F3834] dark:bg-[#0D1917] dark:text-slate-200 dark:hover:bg-[#1F3834]"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Reset Password
                          </button>
                          {acc.company && (
                            <button
                              type="button"
                              onClick={() => setUnlinkTarget(acc)}
                              title="Putuskan tautan akun dari perusahaan (Unlink user_id)"
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50"
                            >
                              <Unlink className="h-3.5 w-3.5" />
                              Putuskan Tautan
                            </button>
                          )}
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
            {filtered.map((acc) => {
              const displayEmail = acc.email ?? acc.company?.email_utama ?? null
              const companyLabel = acc.company
                ? formatCompanyName(
                    acc.company.nama_perusahaan,
                    acc.company.badan_usaha ?? undefined,
                  )
                : null
              return (
                <div key={acc.userId} className="card space-y-2.5 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {acc.fullName}
                      </div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                        {displayEmail ?? 'Email belum tersedia'}
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {acc.dpdName}
                    </span>
                  </div>

                  {acc.company && companyLabel ? (
                    <div className="rounded-lg bg-[#F7F8F6] p-2.5 dark:bg-[#0D1917]">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">
                        {companyLabel}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        KTA: {acc.company.nomor_anggota}
                      </div>
                    </div>
                  ) : (
                    <div className="text-amber-700 dark:text-amber-300">
                      Belum tertaut ke perusahaan anggota.
                    </div>
                  )}

                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Login terakhir:{' '}
                    <strong>
                      {acc.lastSignInAt ? formatLastLogin(acc.lastSignInAt) : 'Belum tercatat'}
                    </strong>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-2.5 dark:border-[#1F3834]">
                    <button
                      type="button"
                      onClick={() => setResetTarget(acc)}
                      disabled={!displayEmail}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 disabled:opacity-40 dark:border-[#1F3834] dark:text-slate-200"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Reset Password
                    </button>
                    {acc.company && (
                      <button
                        type="button"
                        onClick={() => setUnlinkTarget(acc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300"
                      >
                        <Unlink className="h-3.5 w-3.5" /> Putuskan Tautan
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Modal Konfirmasi Reset Password */}
      {resetTarget && (
        <ConfirmModal
          title="Reset Password Akun Anggota"
          message={`Kirim email reset password ke ${resetTarget.email ?? resetTarget.company?.email_utama ?? ''} (${resetTarget.fullName})? Pengguna akan menerima tautan untuk membuat kata sandi baru.`}
          confirmLabel="Kirim Email Reset"
          busy={resetting}
          onConfirm={() => void handleResetPassword()}
          onClose={() => setResetTarget(null)}
        />
      )}

      {/* Modal Konfirmasi Putuskan Tautan Akun (Unlink) */}
      {unlinkTarget && unlinkTarget.company && (
        <ConfirmModal
          title="Putuskan Tautan Akun Anggota (Unlink)"
          message={`Yakin ingin memutuskan tautan akun "${unlinkTarget.fullName}" dari perusahaan "${formatCompanyName(unlinkTarget.company.nama_perusahaan, unlinkTarget.company.badan_usaha ?? undefined)}" (KTA: ${unlinkTarget.company.nomor_anggota})? Setelah diputuskan, perusahaan kembali berstatus Belum Aktivasi dan dapat diklaim ulang oleh PIC yang benar.`}
          confirmLabel="Ya, Putuskan Tautan"
          busy={unlinking}
          onConfirm={() => void handleUnlink()}
          onClose={() => setUnlinkTarget(null)}
        />
      )}
    </div>
  )
}
