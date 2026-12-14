import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'
import type { DpdGovernance } from '../types'
import type { Anggota } from '../types/anggota'
import type { TiketAnggotaRef, TiketAspirasi, TiketDpdRef } from '../types/helpdesk'

const CACHE_PREFIX = 'himki_data_cache_v1:'
const TIKET_CACHE_PREFIX = 'himki_tiket_cache_v1:'
const CACHE_TTL_MS = 5 * 60 * 1000 // 5 menit

// Kolom ringkas & eksplisit (tanpa select('*') dan tanpa kolom berat seperti foto/dokumen/pabrik)
const DPD_GOV_COLS =
  'id, name, ketua_dpd, sekretaris_dpd, alamat_sekretariat, email_sekretariat, telepon_sekretariat, nomor_sk, tanggal_sk, masa_bakti_selesai, aset_showroom, program_daerah'

const TIKET_LIST_COLS =
  'id, kode_tiket, anggota_id, dpd_id, user_id, kategori, prioritas, judul, kronologi, lampiran_url, status, tanggapan_dpd, tanggapan_dpp, created_at, updated_at, anggota:anggota_id ( id, nama_perusahaan, badan_usaha, nomor_anggota ), dpd:dpd_id ( id, name )'

const ANGGOTA_COL_TIERS = [
  // Tier 0 (lengkap untuk Dashboard + Members + Governance)
  'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, created_at, updated_at, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, tahun_berdiri, nomor_npwp, nama_owner, kategori_produk, bidang_usaha, kapasitas_container_bulan, tenaga_kerja_tetap, sertifikat_dimiliki, status_iuran, tahun_iuran_terakhir, riwayat_partisipasi',
  // Tier 1 (bila kolom updated_at belum tersedia di DB)
  'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, created_at, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, tahun_berdiri, nomor_npwp, nama_owner, kategori_produk, bidang_usaha, kapasitas_container_bulan, tenaga_kerja_tetap, sertifikat_dimiliki, status_iuran, tahun_iuran_terakhir, riwayat_partisipasi',
  // Tier 2 (bila kolom iuran/partisipasi Fase 1 belum tersedia)
  'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, created_at, is_ekspor, negara_tujuan_ekspor, nilai_ekspor_usd, tahun_berdiri, nomor_npwp, nama_owner, kategori_produk, bidang_usaha, kapasitas_container_bulan, tenaga_kerja_tetap, sertifikat_dimiliki',
  // Tier 3 (fallback paling dasar)
  'id, nomor_anggota, nama_perusahaan, dpd_id, badan_usaha, skala_usaha, status_keanggotaan, kota_kabupaten, alamat_lengkap, nama_pic, telepon_pic, email_utama, website_url, katalog_url, logo_url, created_at',
] as const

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
}

const DataCacheContext = createContext<DataCacheContextValue | undefined>(undefined)

export function clearAllDataCaches(): void {
  try {
    const keysToDelete: string[] = []
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)
      if (k && (k.startsWith(CACHE_PREFIX) || k.startsWith(TIKET_CACHE_PREFIX))) {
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

  const primary = await build(DPD_GOV_COLS)
  if (!primary.error) {
    return { rows: (primary.data ?? []) as unknown as DpdGovernance[], schemaPending: false }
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

  tiketHasDataRef.current = tiketHasData
  tiketFetchedRef.current = tiketFetchedAt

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

      if (Date.now() - cached.fetchedAt > CACHE_TTL_MS) {
        void runFetch(scopeKey, true)
      }
    } else {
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

      if (Date.now() - cached.fetchedAt > CACHE_TTL_MS) {
        void runTiketFetch(tiketScopeKey, true)
      }
    } else {
      setTiketList([])
      setTiketHasData(false)
      setTiketFetchedAt(null)
      void runTiketFetch(tiketScopeKey, false)
    }
  }, [tiketScopeKey, runTiketFetch])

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
