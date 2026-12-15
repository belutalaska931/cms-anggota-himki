import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'
import type { DpdGovernance } from '../types'
import type { Anggota } from '../types/anggota'
import type { TiketAnggotaRef, TiketAspirasi, TiketDpdRef } from '../types/helpdesk'
import type { YouthMember } from '../types/youth'

const CACHE_PREFIX = 'himki_data_cache_v2:'
const LEGACY_CACHE_PREFIX = 'himki_data_cache_v1:'
const TIKET_CACHE_PREFIX = 'himki_tiket_cache_v1:'
const YOUTH_CACHE_PREFIX = 'himki_youth_cache_v1:'
const MEMBER_PORTAL_CACHE_PREFIX = 'himki_member_portal_cache_v1:'
const CACHE_TTL_MS = 5 * 60 * 1000 // 5 menit

const MEMBER_PORTAL_COL_TIERS: readonly string[] = [
  'id, user_id, nomor_anggota, nama_perusahaan, badan_usaha, skala_usaha, dpd_id, alamat_lengkap, kota_kabupaten, email_utama, telepon_pic, nama_pic, website_url, katalog_url, status_keanggotaan, logo_url, dokumen_legalitas_url, tanggal_terbit_kta, berlaku_sampai, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, created_at, status_badan_usaha, tahun_berdiri, nomor_npwp, alamat_npwp, fax_kantor, alamat_pabrik, alamat_showroom, nama_owner, no_hp_owner, omset_tahunan_idr, pasar_dalam_negeri_persen, pasar_luar_negeri_persen, bidang_usaha, produk_detail, merek_produk, kategori_produk, kebutuhan_bahan_baku, kapasitas_pcs_bulan, kapasitas_container_bulan, tenaga_kerja_tetap, tenaga_kerja_tidak_tetap, dokumen_legalitas, sertifikat_dimiliki, foto_produk_urls, status_iuran, tahun_iuran_terakhir, riwayat_partisipasi, dpd:dpd_id ( id, name )',
  'id, user_id, nomor_anggota, nama_perusahaan, badan_usaha, skala_usaha, dpd_id, alamat_lengkap, kota_kabupaten, email_utama, telepon_pic, nama_pic, website_url, katalog_url, status_keanggotaan, logo_url, dokumen_legalitas_url, tanggal_terbit_kta, berlaku_sampai, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, created_at, dpd:dpd_id ( id, name )',
]

const YOUTH_COL_TIERS = [
  'id, nama_lengkap, dpd_id, nama_usaha, kategori_peran, no_whatsapp, instagram, keterangan, created_at, updated_at',
  'id, nama_lengkap, dpd_id, nama_usaha, kategori_peran, no_whatsapp, instagram, keterangan, created_at',
  'id, nama_lengkap, dpd_id, nama_usaha, kategori_peran, no_whatsapp, instagram, keterangan',
] as const

// Kolom ringkas & eksplisit (tanpa select('*') dan tanpa kolom berat seperti foto/dokumen/pabrik)
const DPD_GOV_COL_TIERS = [
  'id, name, ketua_dpd, sekretaris_dpd, alamat_sekretariat, email_sekretariat, telepon_sekretariat, nomor_sk, tanggal_sk, masa_bakti_selesai, file_sk_url, dokumen_sk_url, aset_showroom, program_daerah',
  'id, name, ketua_dpd, sekretaris_dpd, alamat_sekretariat, email_sekretariat, telepon_sekretariat, nomor_sk, tanggal_sk, masa_bakti_selesai, file_sk_url, aset_showroom, program_daerah',
  'id, name, ketua_dpd, sekretaris_dpd, alamat_sekretariat, email_sekretariat, telepon_sekretariat, nomor_sk, tanggal_sk, masa_bakti_selesai, dokumen_sk_url, aset_showroom, program_daerah',
  'id, name, ketua_dpd, sekretaris_dpd, alamat_sekretariat, email_sekretariat, telepon_sekretariat, nomor_sk, tanggal_sk, masa_bakti_selesai, aset_showroom, program_daerah',
] as const

const TIKET_LIST_COLS =
  'id, kode_tiket, anggota_id, dpd_id, user_id, kategori, prioritas, judul, kronologi, lampiran_url, status, tanggapan_dpd, tanggapan_dpp, created_at, updated_at, anggota:anggota_id ( id, nama_perusahaan, badan_usaha, nomor_anggota ), dpd:dpd_id ( id, name )'

const ANGGOTA_COL_TIERS: readonly string[] = [
  // Tier 0 (lengkap untuk Dashboard + Members + Governance + Status Akun Mandiri user_id)
  'id, user_id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, created_at, updated_at, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, tahun_berdiri, nomor_npwp, nama_owner, kategori_produk, bidang_usaha, kapasitas_container_bulan, tenaga_kerja_tetap, sertifikat_dimiliki, status_iuran, tahun_iuran_terakhir, riwayat_partisipasi',
  // Tier 1 (bila kolom updated_at belum tersedia di DB)
  'id, user_id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, created_at, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, tahun_berdiri, nomor_npwp, nama_owner, kategori_produk, bidang_usaha, kapasitas_container_bulan, tenaga_kerja_tetap, sertifikat_dimiliki, status_iuran, tahun_iuran_terakhir, riwayat_partisipasi',
  // Tier 2 (bila kolom user_id / iuran / partisipasi belum tersedia)
  'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, created_at, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, tahun_berdiri, nomor_npwp, nama_owner, kategori_produk, bidang_usaha, kapasitas_container_bulan, tenaga_kerja_tetap, sertifikat_dimiliki',
  // Tier 3 (fallback paling dasar)
  'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, created_at',
]

interface CachedPayload {
  anggotaList: Anggota[]
  dpdList: DpdGovernance[]
  dpdSchemaPending: boolean
  fetchedAt: number
}

interface CachedTiketPayload {
  tiketList: TiketAspirasi[]
  tiketSchemaPending: boolean
  fetchedAt: number
}

interface CachedYouthPayload {
  youthList: YouthMember[]
  youthSchemaPending: boolean
  fetchedAt: number
}

interface CachedMemberPortalPayload {
  member: Anggota | null
  dpdName: string
  fetchedAt: number
}

interface DataCacheContextValue {
  anggotaList: Anggota[]
  dpdList: DpdGovernance[]
  dpdSchemaPending: boolean
  loading: boolean
  refreshing: boolean
  hasData: boolean
  lastFetchedAt: number | null
  ensureFresh: () => void
  invalidateAndRefetch: () => Promise<void>
  updateCachedDpd: (updated: DpdGovernance) => void
  // Helpdesk & Aspirasi Cache
  tiketList: TiketAspirasi[]
  tiketSchemaPending: boolean
  activeTiketCount: number
  tiketLoading: boolean
  tiketRefreshing: boolean
  tiketHasData: boolean
  ensureTiketFresh: () => void
  invalidateTiket: () => Promise<void>
  upsertCachedTiket: (ticket: TiketAspirasi) => void
  // Youth HIMKI Cache
  youthList: YouthMember[]
  youthSchemaPending: boolean
  youthLoading: boolean
  youthRefreshing: boolean
  youthHasData: boolean
  ensureYouthFresh: () => void
  invalidateYouth: () => Promise<void>
  upsertCachedYouth: (item: YouthMember) => void
  removeCachedYouth: (id: string) => void
  // Member Portal Self-Service Cache
  myMember: Anggota | null
  myDpdName: string
  myMemberLoading: boolean
  myMemberHasData: boolean
  myMemberError: string | null
  ensureMyMemberFresh: () => void
  invalidateMyMember: () => Promise<void>
  updateCachedMyMember: (updated: Anggota) => void
}

const DataCacheContext = createContext<DataCacheContextValue | undefined>(undefined)

export function clearAllDataCaches(): void {
  try {
    const keysToDelete: string[] = []
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)
      if (
        k &&
        (k.startsWith(CACHE_PREFIX) ||
          k.startsWith(LEGACY_CACHE_PREFIX) ||
          k.startsWith(TIKET_CACHE_PREFIX) ||
          k.startsWith(YOUTH_CACHE_PREFIX) ||
          k.startsWith(MEMBER_PORTAL_CACHE_PREFIX))
      ) {
        keysToDelete.push(k)
      }
    }
    for (const k of keysToDelete) sessionStorage.removeItem(k)
  } catch {
    /* Abaikan bila sessionStorage diblokir */
  }
}

function readCache(key: string): CachedPayload | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedPayload>
    if (
      !Array.isArray(parsed.anggotaList) ||
      !Array.isArray(parsed.dpdList) ||
      typeof parsed.fetchedAt !== 'number'
    ) {
      return null
    }
    return {
      anggotaList: parsed.anggotaList as Anggota[],
      dpdList: parsed.dpdList as DpdGovernance[],
      dpdSchemaPending: Boolean(parsed.dpdSchemaPending),
      fetchedAt: parsed.fetchedAt,
    }
  } catch {
    return null
  }
}

function writeCache(key: string, payload: CachedPayload): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(payload))
  } catch {
    /* Abaikan bila melebihi kuota sessionStorage — cache memori React tetap aktif */
  }
}

function readTiketCache(key: string): CachedTiketPayload | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedTiketPayload>
    if (!Array.isArray(parsed.tiketList) || typeof parsed.fetchedAt !== 'number') return null
    return {
      tiketList: parsed.tiketList as TiketAspirasi[],
      tiketSchemaPending: Boolean(parsed.tiketSchemaPending),
      fetchedAt: parsed.fetchedAt,
    }
  } catch {
    return null
  }
}

function writeTiketCache(key: string, payload: CachedTiketPayload): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(payload))
  } catch {
    /* Abaikan bila melebihi kuota sessionStorage */
  }
}

function readYouthCache(key: string): CachedYouthPayload | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedYouthPayload>
    if (!Array.isArray(parsed.youthList) || typeof parsed.fetchedAt !== 'number') return null
    return {
      youthList: parsed.youthList as YouthMember[],
      youthSchemaPending: Boolean(parsed.youthSchemaPending),
      fetchedAt: parsed.fetchedAt,
    }
  } catch {
    return null
  }
}

function writeYouthCache(key: string, payload: CachedYouthPayload): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(payload))
  } catch {
    /* Abaikan bila melebihi kuota sessionStorage */
  }
}

function readMemberPortalCache(key: string): CachedMemberPortalPayload | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedMemberPortalPayload>
    if (typeof parsed.fetchedAt !== 'number') return null
    return {
      member: (parsed.member ?? null) as Anggota | null,
      dpdName: typeof parsed.dpdName === 'string' ? parsed.dpdName : 'DPD HIMKI',
      fetchedAt: parsed.fetchedAt,
    }
  } catch {
    return null
  }
}

function writeMemberPortalCache(key: string, payload: CachedMemberPortalPayload): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(payload))
  } catch {
    /* Abaikan bila melebihi kuota sessionStorage */
  }
}

async function fetchMyMemberCompany(
  userId: string,
  fallbackDpdName?: string | null,
): Promise<{ member: Anggota | null; dpdName: string; errorMsg: string | null }> {
  let lastRes: { data: unknown; error: { code?: string; message: string } | null } = {
    data: null,
    error: null,
  }

  for (const cols of MEMBER_PORTAL_COL_TIERS) {
    const res = await supabase
      .from('anggota')
      .select(cols)
      .eq('user_id', userId)
      .single()
    lastRes = res
    if (!res.error && res.data) break
    if (res.error?.code === 'PGRST116') break
  }

  if (lastRes.error || !lastRes.data) {
    return {
      member: null,
      dpdName: fallbackDpdName ?? 'DPD HIMKI',
      errorMsg:
        lastRes.error?.code === 'PGRST116'
          ? 'Akun Anda belum terhubung ke data perusahaan HIMKI manapun. Hubungi Sekretariat DPD/DPP HIMKI.'
          : lastRes.error?.message ?? 'Data perusahaan tidak ditemukan.',
    }
  }

  const raw = lastRes.data as unknown as Anggota & {
    dpd?: { id: string; name?: string; nama_dpd?: string } | { id: string; name?: string; nama_dpd?: string }[] | null
  }
  const dpdObj = Array.isArray(raw.dpd) ? (raw.dpd[0] ?? null) : raw.dpd
  const resolvedDpdName = dpdObj?.name ?? dpdObj?.nama_dpd ?? fallbackDpdName ?? 'DPD HIMKI'

  return {
    member: { ...raw, dpd: dpdObj ? { id: dpdObj.id, name: resolvedDpdName } : null },
    dpdName: resolvedDpdName,
    errorMsg: null,
  }
}

function normalizeTiketRow(raw: unknown): TiketAspirasi {
  const row = raw as Omit<TiketAspirasi, 'anggota' | 'dpd'> & {
    anggota?: TiketAnggotaRef | TiketAnggotaRef[] | null
    dpd?: TiketDpdRef | TiketDpdRef[] | null
  }
  const anggota = Array.isArray(row.anggota) ? (row.anggota[0] ?? null) : (row.anggota ?? null)
  const dpd = Array.isArray(row.dpd) ? (row.dpd[0] ?? null) : (row.dpd ?? null)
  return { ...row, anggota, dpd }
}

async function fetchDpdList(lockedDpdId: string | null): Promise<{
  rows: DpdGovernance[]
  schemaPending: boolean
}> {
  const build = (cols: string) => {
    let q = supabase.from('dpd').select(cols)
    if (lockedDpdId) q = q.eq('id', lockedDpdId)
    else q = q.order('name')
    return q
  }

  for (const cols of DPD_GOV_COL_TIERS) {
    const res = await build(cols)
    if (!res.error) {
      return { rows: (res.data ?? []) as unknown as DpdGovernance[], schemaPending: false }
    }
  }

  const fallback = await build('id, name')
  if (fallback.error) throw fallback.error
  return { rows: (fallback.data ?? []) as unknown as DpdGovernance[], schemaPending: true }
}

async function fetchAllAnggotaList(lockedDpdId: string | null): Promise<Anggota[]> {
  const pageSize = 1000
  const all: Anggota[] = []
  let from = 0
  let tier = 0

  while (true) {
    let q = supabase
      .from('anggota')
      .select(ANGGOTA_COL_TIERS[tier])
      .order('nama_perusahaan')
      .range(from, from + pageSize - 1)
    if (lockedDpdId) q = q.eq('dpd_id', lockedDpdId)

    const { data, error } = await q
    if (error) {
      if (from === 0 && tier < ANGGOTA_COL_TIERS.length - 1) {
        tier++
        continue
      }
      throw error
    }

    const batch = (data ?? []) as unknown as Anggota[]
    all.push(...batch)
    if (batch.length < pageSize) break
    from += pageSize
  }
  return all
}

async function fetchTiketList(lockedDpdId: string | null): Promise<{
  rows: TiketAspirasi[]
  schemaPending: boolean
}> {
  let q = supabase
    .from('tiket_aspirasi')
    .select(TIKET_LIST_COLS)
    .order('created_at', { ascending: false })
    .limit(500)

  if (lockedDpdId) q = q.eq('dpd_id', lockedDpdId)

  const { data, error } = await q
  if (error) {
    const msg = error.message.toLowerCase()
    if (error.code === '42P01' || msg.includes('tiket_aspirasi') || msg.includes('does not exist') || msg.includes('relation')) {
      return { rows: [], schemaPending: true }
    }
    throw error
  }
  return {
    rows: (data ?? []).map(normalizeTiketRow),
    schemaPending: false,
  }
}

async function fetchAllYouthList(lockedDpdId: string | null): Promise<{
  rows: YouthMember[]
  schemaPending: boolean
}> {
  const pageSize = 1000
  const all: YouthMember[] = []
  let from = 0
  let tier = 0

  while (true) {
    let q = supabase
      .from('youth_members')
      .select(YOUTH_COL_TIERS[tier])
      .order('nama_lengkap')
      .range(from, from + pageSize - 1)
    if (lockedDpdId) q = q.eq('dpd_id', lockedDpdId)

    const { data, error } = await q
    if (error) {
      const msg = error.message.toLowerCase()
      if (
        error.code === '42P01' ||
        (msg.includes('youth_members') && (msg.includes('does not exist') || msg.includes('relation')))
      ) {
        return { rows: [], schemaPending: true }
      }
      if (from === 0 && tier < YOUTH_COL_TIERS.length - 1) {
        tier++
        continue
      }
      throw error
    }

    const batch = (data ?? []) as unknown as YouthMember[]
    all.push(...batch)
    if (batch.length < pageSize) break
    from += pageSize
  }

  return { rows: all, schemaPending: false }
}

export function DataCacheProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  const toast = useToast()

  const isStaff =
    profile?.role === 'superadmin_dpp' ||
    profile?.role === 'admin_pusat' ||
    profile?.role === 'admin_dpd'
  const isAdminDpd = profile?.role === 'admin_dpd'
  const lockedDpdId = isAdminDpd ? (profile?.dpd_id ?? '') : null

  const scopeKey = useMemo(() => {
    if (!user || !profile || !isStaff) return null
    return `${CACHE_PREFIX}${user.id}:${profile.role}:${profile.dpd_id ?? 'all'}`
  }, [user, profile, isStaff])

  const tiketScopeKey = useMemo(() => {
    if (!user || !profile) return null
    return `${TIKET_CACHE_PREFIX}${user.id}:${profile.role}:${profile.dpd_id ?? 'all'}`
  }, [user, profile])

  const youthScopeKey = useMemo(() => {
    if (!user || !profile || !isStaff) return null
    return `${YOUTH_CACHE_PREFIX}${user.id}:${profile.role}:${profile.dpd_id ?? 'all'}`
  }, [user, profile, isStaff])

  const memberScopeKey = useMemo(() => {
    if (!user || !profile || profile.role !== 'member') return null
    return `${MEMBER_PORTAL_CACHE_PREFIX}${user.id}`
  }, [user, profile])

  // State Anggota & DPD
  const [anggotaList, setAnggotaList] = useState<Anggota[]>([])
  const [dpdList, setDpdList] = useState<DpdGovernance[]>([])
  const [dpdSchemaPending, setDpdSchemaPending] = useState(false)
  const [hasData, setHasData] = useState(false)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null)

  const inFlightRef = useRef<Promise<void> | null>(null)
  const activeScopeRef = useRef<string | null>(null)
  const hasDataRef = useRef(false)
  const lastFetchedRef = useRef<number | null>(null)
  const revalidatedScopeOnLoadRef = useRef<string | null>(null)

  hasDataRef.current = hasData
  lastFetchedRef.current = lastFetchedAt

  // State Tiket Helpdesk
  const [tiketList, setTiketList] = useState<TiketAspirasi[]>([])
  const [tiketSchemaPending, setTiketSchemaPending] = useState(false)
  const [tiketHasData, setTiketHasData] = useState(false)
  const [tiketLoading, setTiketLoading] = useState(false)
  const [tiketRefreshing, setTiketRefreshing] = useState(false)
  const [tiketFetchedAt, setTiketFetchedAt] = useState<number | null>(null)

  const tiketInFlightRef = useRef<Promise<void> | null>(null)
  const tiketActiveScopeRef = useRef<string | null>(null)
  const tiketHasDataRef = useRef(false)
  const tiketFetchedRef = useRef<number | null>(null)
  const revalidatedTiketOnLoadRef = useRef<string | null>(null)

  tiketHasDataRef.current = tiketHasData
  tiketFetchedRef.current = tiketFetchedAt

  // State Youth HIMKI
  const [youthList, setYouthList] = useState<YouthMember[]>([])
  const [youthSchemaPending, setYouthSchemaPending] = useState(false)
  const [youthHasData, setYouthHasData] = useState(false)
  const [youthLoading, setYouthLoading] = useState(false)
  const [youthRefreshing, setYouthRefreshing] = useState(false)
  const [youthFetchedAt, setYouthFetchedAt] = useState<number | null>(null)

  const youthInFlightRef = useRef<Promise<void> | null>(null)
  const youthActiveScopeRef = useRef<string | null>(null)
  const youthHasDataRef = useRef(false)
  const youthFetchedRef = useRef<number | null>(null)
  const revalidatedYouthOnLoadRef = useRef<string | null>(null)

  youthHasDataRef.current = youthHasData
  youthFetchedRef.current = youthFetchedAt

  // State Portal Mandiri Anggota
  const [myMember, setMyMember] = useState<Anggota | null>(null)
  const [myDpdName, setMyDpdName] = useState<string>('DPD HIMKI')
  const [myMemberHasData, setMyMemberHasData] = useState(false)
  const [myMemberLoading, setMyMemberLoading] = useState(false)
  const [myMemberError, setMyMemberError] = useState<string | null>(null)
  const [myMemberFetchedAt, setMyMemberFetchedAt] = useState<number | null>(null)

  const myMemberInFlightRef = useRef<Promise<void> | null>(null)
  const myMemberActiveScopeRef = useRef<string | null>(null)
  const myMemberHasDataRef = useRef(false)
  const myMemberFetchedRef = useRef<number | null>(null)
  const revalidatedMemberOnLoadRef = useRef<string | null>(null)

  myMemberHasDataRef.current = myMemberHasData
  myMemberFetchedRef.current = myMemberFetchedAt

  const runFetch = useCallback(
    async (targetKey: string, silent: boolean) => {
      if (inFlightRef.current && activeScopeRef.current === targetKey) {
        return inFlightRef.current
      }

      if (isAdminDpd && !lockedDpdId) {
        setAnggotaList([])
        setDpdList([])
        setDpdSchemaPending(false)
        setHasData(true)
        setLoading(false)
        setRefreshing(false)
        setLastFetchedAt(Date.now())
        return
      }

      activeScopeRef.current = targetKey
      if (silent && hasDataRef.current) setRefreshing(true)
      else setLoading(true)

      const promise = (async () => {
        try {
          const [dpdRes, anggotaRes] = await Promise.all([
            fetchDpdList(lockedDpdId),
            fetchAllAnggotaList(lockedDpdId),
          ])
          if (activeScopeRef.current !== targetKey) return
          const now = Date.now()
          const payload: CachedPayload = {
            anggotaList: anggotaRes,
            dpdList: dpdRes.rows,
            dpdSchemaPending: dpdRes.schemaPending,
            fetchedAt: now,
          }
          setAnggotaList(payload.anggotaList)
          setDpdList(payload.dpdList)
          setDpdSchemaPending(payload.dpdSchemaPending)
          setHasData(true)
          setLastFetchedAt(now)
          writeCache(targetKey, payload)
        } catch (err) {
          if (activeScopeRef.current !== targetKey) return
          if (!silent || !hasDataRef.current) {
            toast.error(`Gagal memuat data: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
          }
        } finally {
          if (activeScopeRef.current === targetKey) {
            setLoading(false)
            setRefreshing(false)
            inFlightRef.current = null
          }
        }
      })()

      inFlightRef.current = promise
      return promise
    },
    [isAdminDpd, lockedDpdId, toast],
  )

  const runTiketFetch = useCallback(
    async (targetKey: string, silent: boolean) => {
      if (tiketInFlightRef.current && tiketActiveScopeRef.current === targetKey) {
        return tiketInFlightRef.current
      }

      if (isAdminDpd && !lockedDpdId) {
        setTiketList([])
        setTiketSchemaPending(false)
        setTiketHasData(true)
        setTiketLoading(false)
        setTiketRefreshing(false)
        setTiketFetchedAt(Date.now())
        return
      }

      tiketActiveScopeRef.current = targetKey
      if (silent && tiketHasDataRef.current) setTiketRefreshing(true)
      else setTiketLoading(true)

      const promise = (async () => {
        try {
          const res = await fetchTiketList(isAdminDpd ? lockedDpdId : null)
          if (tiketActiveScopeRef.current !== targetKey) return
          const now = Date.now()
          const payload: CachedTiketPayload = {
            tiketList: res.rows,
            tiketSchemaPending: res.schemaPending,
            fetchedAt: now,
          }
          setTiketList(payload.tiketList)
          setTiketSchemaPending(payload.tiketSchemaPending)
          setTiketHasData(true)
          setTiketFetchedAt(now)
          writeTiketCache(targetKey, payload)
        } catch (err) {
          if (tiketActiveScopeRef.current !== targetKey) return
          if (!silent || !tiketHasDataRef.current) {
            toast.error(`Gagal memuat tiket helpdesk: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
          }
        } finally {
          if (tiketActiveScopeRef.current === targetKey) {
            setTiketLoading(false)
            setTiketRefreshing(false)
            tiketInFlightRef.current = null
          }
        }
      })()

      tiketInFlightRef.current = promise
      return promise
    },
    [isAdminDpd, lockedDpdId, toast],
  )

  const runYouthFetch = useCallback(
    async (targetKey: string, silent: boolean) => {
      if (youthInFlightRef.current && youthActiveScopeRef.current === targetKey) {
        return youthInFlightRef.current
      }

      if (isAdminDpd && !lockedDpdId) {
        setYouthList([])
        setYouthSchemaPending(false)
        setYouthHasData(true)
        setYouthLoading(false)
        setYouthRefreshing(false)
        setYouthFetchedAt(Date.now())
        return
      }

      youthActiveScopeRef.current = targetKey
      if (silent && youthHasDataRef.current) setYouthRefreshing(true)
      else setYouthLoading(true)

      const promise = (async () => {
        try {
          const res = await fetchAllYouthList(isAdminDpd ? lockedDpdId : null)
          if (youthActiveScopeRef.current !== targetKey) return
          const now = Date.now()
          const payload: CachedYouthPayload = {
            youthList: res.rows,
            youthSchemaPending: res.schemaPending,
            fetchedAt: now,
          }
          setYouthList(payload.youthList)
          setYouthSchemaPending(payload.youthSchemaPending)
          setYouthHasData(true)
          setYouthFetchedAt(now)
          writeYouthCache(targetKey, payload)
        } catch (err) {
          if (youthActiveScopeRef.current !== targetKey) return
          if (!silent || !youthHasDataRef.current) {
            toast.error(`Gagal memuat data Youth HIMKI: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
          }
        } finally {
          if (youthActiveScopeRef.current === targetKey) {
            setYouthLoading(false)
            setYouthRefreshing(false)
            youthInFlightRef.current = null
          }
        }
      })()

      youthInFlightRef.current = promise
      return promise
    },
    [isAdminDpd, lockedDpdId, toast],
  )

  const runMyMemberFetch = useCallback(
    async (targetKey: string, silent: boolean) => {
      if (!user) return
      if (myMemberInFlightRef.current && myMemberActiveScopeRef.current === targetKey) {
        return myMemberInFlightRef.current
      }

      myMemberActiveScopeRef.current = targetKey
      if (!silent || !myMemberHasDataRef.current) setMyMemberLoading(true)

      const promise = (async () => {
        try {
          const res = await fetchMyMemberCompany(user.id, profile?.dpd?.name)
          if (myMemberActiveScopeRef.current !== targetKey) return
          const now = Date.now()
          setMyMember(res.member)
          setMyDpdName(res.dpdName)
          setMyMemberError(res.errorMsg)
          setMyMemberHasData(true)
          setMyMemberFetchedAt(now)
          if (res.member) {
            writeMemberPortalCache(targetKey, {
              member: res.member,
              dpdName: res.dpdName,
              fetchedAt: now,
            })
          }
        } catch (err) {
          if (myMemberActiveScopeRef.current !== targetKey) return
          if (!silent || !myMemberHasDataRef.current) {
            setMyMemberError(err instanceof Error ? err.message : 'Gagal memuat data perusahaan.')
          }
        } finally {
          if (myMemberActiveScopeRef.current === targetKey) {
            setMyMemberLoading(false)
            myMemberInFlightRef.current = null
          }
        }
      })()

      myMemberInFlightRef.current = promise
      return promise
    },
    [user, profile?.dpd?.name],
  )

  // Hidrasi instan Anggota & DPD dari sessionStorage
  useEffect(() => {
    if (!scopeKey) {
      activeScopeRef.current = null
      inFlightRef.current = null
      setAnggotaList([])
      setDpdList([])
      setDpdSchemaPending(false)
      setHasData(false)
      setLoading(false)
      setRefreshing(false)
      setLastFetchedAt(null)
      if (!user) clearAllDataCaches()
      return
    }

    const cached = readCache(scopeKey)
    if (cached) {
      activeScopeRef.current = scopeKey
      setAnggotaList(cached.anggotaList)
      setDpdList(cached.dpdList)
      setDpdSchemaPending(cached.dpdSchemaPending)
      setHasData(true)
      setLastFetchedAt(cached.fetchedAt)
      setLoading(false)

      // Revalidate otomatis di latar belakang setiap kali halaman dimuat ulang (F5 / reload browser)
      if (
        revalidatedScopeOnLoadRef.current !== scopeKey ||
        Date.now() - cached.fetchedAt > CACHE_TTL_MS
      ) {
        revalidatedScopeOnLoadRef.current = scopeKey
        void runFetch(scopeKey, true)
      }
    } else {
      revalidatedScopeOnLoadRef.current = scopeKey
      setAnggotaList([])
      setDpdList([])
      setHasData(false)
      setLastFetchedAt(null)
      void runFetch(scopeKey, false)
    }
  }, [scopeKey, user, runFetch])

  // Hidrasi instan Tiket Helpdesk dari sessionStorage (Pengurus & Member)
  useEffect(() => {
    if (!tiketScopeKey) {
      tiketActiveScopeRef.current = null
      tiketInFlightRef.current = null
      setTiketList([])
      setTiketSchemaPending(false)
      setTiketHasData(false)
      setTiketLoading(false)
      setTiketRefreshing(false)
      setTiketFetchedAt(null)
      return
    }

    const cached = readTiketCache(tiketScopeKey)
    if (cached) {
      tiketActiveScopeRef.current = tiketScopeKey
      setTiketList(cached.tiketList)
      setTiketSchemaPending(cached.tiketSchemaPending)
      setTiketHasData(true)
      setTiketFetchedAt(cached.fetchedAt)
      setTiketLoading(false)

      // Revalidate otomatis di latar belakang saat reload browser (F5)
      if (
        revalidatedTiketOnLoadRef.current !== tiketScopeKey ||
        Date.now() - cached.fetchedAt > CACHE_TTL_MS
      ) {
        revalidatedTiketOnLoadRef.current = tiketScopeKey
        void runTiketFetch(tiketScopeKey, true)
      }
    } else {
      revalidatedTiketOnLoadRef.current = tiketScopeKey
      setTiketList([])
      setTiketHasData(false)
      setTiketFetchedAt(null)
      void runTiketFetch(tiketScopeKey, false)
    }
  }, [tiketScopeKey, runTiketFetch])

  // Hidrasi instan Youth HIMKI dari sessionStorage (Khusus Pengurus)
  useEffect(() => {
    if (!youthScopeKey) {
      youthActiveScopeRef.current = null
      youthInFlightRef.current = null
      setYouthList([])
      setYouthSchemaPending(false)
      setYouthHasData(false)
      setYouthLoading(false)
      setYouthRefreshing(false)
      setYouthFetchedAt(null)
      return
    }

    const cached = readYouthCache(youthScopeKey)
    if (cached) {
      youthActiveScopeRef.current = youthScopeKey
      setYouthList(cached.youthList)
      setYouthSchemaPending(cached.youthSchemaPending)
      setYouthHasData(true)
      setYouthFetchedAt(cached.fetchedAt)
      setYouthLoading(false)

      // Revalidate otomatis di latar belakang saat reload browser (F5)
      if (
        revalidatedYouthOnLoadRef.current !== youthScopeKey ||
        Date.now() - cached.fetchedAt > CACHE_TTL_MS
      ) {
        revalidatedYouthOnLoadRef.current = youthScopeKey
        void runYouthFetch(youthScopeKey, true)
      }
    } else {
      setYouthList([])
      setYouthHasData(false)
      setYouthFetchedAt(null)
    }
  }, [youthScopeKey, runYouthFetch])

  // Hidrasi instan Portal Mandiri Anggota dari sessionStorage (0ms saat pindah menu + revalidate F5)
  useEffect(() => {
    if (!memberScopeKey) {
      myMemberActiveScopeRef.current = null
      myMemberInFlightRef.current = null
      setMyMember(null)
      setMyDpdName('DPD HIMKI')
      setMyMemberHasData(false)
      setMyMemberLoading(false)
      setMyMemberError(null)
      setMyMemberFetchedAt(null)
      return
    }

    const cached = readMemberPortalCache(memberScopeKey)
    if (cached && cached.member) {
      myMemberActiveScopeRef.current = memberScopeKey
      setMyMember(cached.member)
      setMyDpdName(cached.dpdName)
      setMyMemberError(null)
      setMyMemberHasData(true)
      setMyMemberFetchedAt(cached.fetchedAt)
      setMyMemberLoading(false)

      if (
        revalidatedMemberOnLoadRef.current !== memberScopeKey ||
        Date.now() - cached.fetchedAt > CACHE_TTL_MS
      ) {
        revalidatedMemberOnLoadRef.current = memberScopeKey
        void runMyMemberFetch(memberScopeKey, true)
      }
    } else {
      revalidatedMemberOnLoadRef.current = memberScopeKey
      setMyMember(null)
      setMyMemberHasData(false)
      setMyMemberFetchedAt(null)
      void runMyMemberFetch(memberScopeKey, false)
    }
  }, [memberScopeKey, runMyMemberFetch])

  const ensureFresh = useCallback(() => {
    if (!scopeKey) return
    if (!hasDataRef.current) {
      void runFetch(scopeKey, false)
      return
    }
    const fetchedAt = lastFetchedRef.current ?? 0
    if (Date.now() - fetchedAt > CACHE_TTL_MS) {
      void runFetch(scopeKey, true)
    }
  }, [scopeKey, runFetch])

  const invalidateAndRefetch = useCallback(async () => {
    if (!scopeKey) return
    await runFetch(scopeKey, hasDataRef.current)
  }, [scopeKey, runFetch])

  const updateCachedDpd = useCallback(
    (updated: DpdGovernance) => {
      setDpdList((prev) => {
        const next = prev.map((d) => (d.id === updated.id ? updated : d))
        if (scopeKey) {
          writeCache(scopeKey, {
            anggotaList,
            dpdList: next,
            dpdSchemaPending,
            fetchedAt: Date.now(),
          })
        }
        return next
      })
      setLastFetchedAt(Date.now())
    },
    [scopeKey, anggotaList, dpdSchemaPending],
  )

  const ensureTiketFresh = useCallback(() => {
    if (!tiketScopeKey) return
    if (!tiketHasDataRef.current) {
      void runTiketFetch(tiketScopeKey, false)
      return
    }
    const fetchedAt = tiketFetchedRef.current ?? 0
    if (Date.now() - fetchedAt > CACHE_TTL_MS) {
      void runTiketFetch(tiketScopeKey, true)
    }
  }, [tiketScopeKey, runTiketFetch])

  const invalidateTiket = useCallback(async () => {
    if (!tiketScopeKey) return
    await runTiketFetch(tiketScopeKey, tiketHasDataRef.current)
  }, [tiketScopeKey, runTiketFetch])

  const upsertCachedTiket = useCallback(
    (ticket: TiketAspirasi) => {
      setTiketList((prev) => {
        const exists = prev.some((t) => t.id === ticket.id)
        const next = exists
          ? prev.map((t) => (t.id === ticket.id ? ticket : t))
          : [ticket, ...prev]
        if (tiketScopeKey) {
          writeTiketCache(tiketScopeKey, {
            tiketList: next,
            tiketSchemaPending,
            fetchedAt: Date.now(),
          })
        }
        return next
      })
      setTiketHasData(true)
      setTiketFetchedAt(Date.now())
    },
    [tiketScopeKey, tiketSchemaPending],
  )

  const activeTiketCount = useMemo(
    () => tiketList.filter((t) => t.status !== 'Selesai').length,
    [tiketList],
  )

  const ensureYouthFresh = useCallback(() => {
    if (!youthScopeKey) return
    if (!youthHasDataRef.current) {
      void runYouthFetch(youthScopeKey, false)
      return
    }
    const fetchedAt = youthFetchedRef.current ?? 0
    if (Date.now() - fetchedAt > CACHE_TTL_MS) {
      void runYouthFetch(youthScopeKey, true)
    }
  }, [youthScopeKey, runYouthFetch])

  const invalidateYouth = useCallback(async () => {
    if (!youthScopeKey) return
    try {
      sessionStorage.removeItem(youthScopeKey)
    } catch {
      /* Abaikan */
    }
    await runYouthFetch(youthScopeKey, youthHasDataRef.current)
  }, [youthScopeKey, runYouthFetch])

  const upsertCachedYouth = useCallback(
    (item: YouthMember) => {
      setYouthList((prev) => {
        const exists = prev.some((y) => y.id === item.id)
        const next = (
          exists ? prev.map((y) => (y.id === item.id ? item : y)) : [item, ...prev]
        ).sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap, 'id'))
        if (youthScopeKey) {
          writeYouthCache(youthScopeKey, {
            youthList: next,
            youthSchemaPending,
            fetchedAt: Date.now(),
          })
        }
        return next
      })
      setYouthHasData(true)
      setYouthFetchedAt(Date.now())
    },
    [youthScopeKey, youthSchemaPending],
  )

  const removeCachedYouth = useCallback(
    (id: string) => {
      setYouthList((prev) => {
        const next = prev.filter((y) => y.id !== id)
        if (youthScopeKey) {
          writeYouthCache(youthScopeKey, {
            youthList: next,
            youthSchemaPending,
            fetchedAt: Date.now(),
          })
        }
        return next
      })
      setYouthFetchedAt(Date.now())
    },
    [youthScopeKey, youthSchemaPending],
  )

  const ensureMyMemberFresh = useCallback(() => {
    if (!memberScopeKey) return
    if (!myMemberHasDataRef.current) {
      void runMyMemberFetch(memberScopeKey, false)
      return
    }
    const fetchedAt = myMemberFetchedRef.current ?? 0
    if (Date.now() - fetchedAt > CACHE_TTL_MS) {
      void runMyMemberFetch(memberScopeKey, true)
    }
  }, [memberScopeKey, runMyMemberFetch])

  const invalidateMyMember = useCallback(async () => {
    if (!memberScopeKey) return
    await runMyMemberFetch(memberScopeKey, myMemberHasDataRef.current)
  }, [memberScopeKey, runMyMemberFetch])

  const updateCachedMyMember = useCallback(
    (updated: Anggota) => {
      const now = Date.now()
      setMyMember(updated)
      setMyMemberHasData(true)
      setMyMemberError(null)
      setMyMemberFetchedAt(now)
      if (memberScopeKey) {
        writeMemberPortalCache(memberScopeKey, {
          member: updated,
          dpdName: myDpdName,
          fetchedAt: now,
        })
      }
    },
    [memberScopeKey, myDpdName],
  )

  const value = useMemo<DataCacheContextValue>(
    () => ({
      anggotaList,
      dpdList,
      dpdSchemaPending,
      loading,
      refreshing,
      hasData,
      lastFetchedAt,
      ensureFresh,
      invalidateAndRefetch,
      updateCachedDpd,
      tiketList,
      tiketSchemaPending,
      activeTiketCount,
      tiketLoading,
      tiketRefreshing,
      tiketHasData,
      ensureTiketFresh,
      invalidateTiket,
      upsertCachedTiket,
      youthList,
      youthSchemaPending,
      youthLoading,
      youthRefreshing,
      youthHasData,
      ensureYouthFresh,
      invalidateYouth,
      upsertCachedYouth,
      removeCachedYouth,
      myMember,
      myDpdName,
      myMemberLoading,
      myMemberHasData,
      myMemberError,
      ensureMyMemberFresh,
      invalidateMyMember,
      updateCachedMyMember,
    }),
    [
      anggotaList,
      dpdList,
      dpdSchemaPending,
      loading,
      refreshing,
      hasData,
      lastFetchedAt,
      ensureFresh,
      invalidateAndRefetch,
      updateCachedDpd,
      tiketList,
      tiketSchemaPending,
      activeTiketCount,
      tiketLoading,
      tiketRefreshing,
      tiketHasData,
      ensureTiketFresh,
      invalidateTiket,
      upsertCachedTiket,
      youthList,
      youthSchemaPending,
      youthLoading,
      youthRefreshing,
      youthHasData,
      ensureYouthFresh,
      invalidateYouth,
      upsertCachedYouth,
      removeCachedYouth,
      myMember,
      myDpdName,
      myMemberLoading,
      myMemberHasData,
      myMemberError,
      ensureMyMemberFresh,
      invalidateMyMember,
      updateCachedMyMember,
    ],
  )

  return <DataCacheContext.Provider value={value}>{children}</DataCacheContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDataCache(): DataCacheContextValue {
  const ctx = useContext(DataCacheContext)
  if (!ctx) throw new Error('useDataCache harus dipakai di dalam DataCacheProvider')
  return ctx
}
