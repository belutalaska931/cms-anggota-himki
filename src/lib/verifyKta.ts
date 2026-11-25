import { supabase } from './supabase'

export interface PublicVerifyResult {
  id: string
  nomor_anggota: string
  nama_perusahaan: string
  badan_usaha: string | null
  dpd_name: string | null
  status_keanggotaan: string
  tanggal_terbit_kta: string | null
  berlaku_sampai: string | null
  created_at?: string | null
}

export async function lookupPublicKta(
  lookupKey: string,
): Promise<{ record: PublicVerifyResult | null; error: string | null }> {
  const key = lookupKey.trim()
  if (!key) return { record: null, error: null }
  const { data, error } = await supabase.rpc('verify_anggota_public', { lookup_key: key })
  if (error) return { record: null, error: error.message }
  const raw = Array.isArray(data) ? data[0] : data
  if (!raw || typeof raw !== 'object') return { record: null, error: null }
  return { record: raw as PublicVerifyResult, error: null }
}
