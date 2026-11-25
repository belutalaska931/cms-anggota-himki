import { supabase } from './supabase'

export interface PublicVerifyResult {
  id: string
  nomor_anggota: string
  nama_perusahaan: string
  badan_usaha: string | null
  nama_dpd: string
  status_keanggotaan: string
  tanggal_terbit_kta: string | null
  berlaku_sampai: string | null
  created_at?: string | null
}

const DPD_CODE_MAP: { pattern: RegExp; label: string }[] = [
  { pattern: /\/DKI\/|\/JKT\//i, label: 'DPD DKI Jabodetabek' },
  { pattern: /\/SMR\//i, label: 'DPD Semarang Raya' },
  { pattern: /\/JPR\//i, label: 'DPD Jepara Raya' },
  { pattern: /\/JATIM\/|\/JTM\/|\/SBY\//i, label: 'DPD Jawa Timur' },
  { pattern: /\/BALI\/|\/BLI\//i, label: 'DPD Bali' },
  { pattern: /\/SLEMAN\s*RAYA\/|\/SLM\//i, label: 'DPD Sleman Raya' },
  { pattern: /\/NTB\//i, label: 'DPD NTB' },
  { pattern: /\/ACEH\/|\/ACH\//i, label: 'DPD Aceh' },
  { pattern: /\/SUMUT\/|\/MDN\//i, label: 'DPD Sumatra Utara' },
  { pattern: /\/SUMSEL\/|\/PLG\//i, label: 'DPD Sumatra Selatan' },
  { pattern: /\/BANTEN\/|\/BTN\//i, label: 'DPD Banten' },
  { pattern: /\/BANDUNG(\s*RAYA)?\/|\/BDG\//i, label: 'DPD Bandung Raya' },
  { pattern: /\/CIREBON(\s*RAYA)?\/|\/CRB\//i, label: 'DPD Cirebon Raya' },
  { pattern: /\/PRIANGAN\/|\/PRG\//i, label: 'DPD Priangan' },
  { pattern: /\/SOLO(\s*RAYA)?\/|\/SLO\//i, label: 'DPD Solo Raya' },
  { pattern: /\/DIY\/|\/YOG\/|\/JOG\//i, label: 'DPD D.I. Yogyakarta' },
  { pattern: /\/KALSEL\/|\/BJM\//i, label: 'DPD Kalimantan Selatan' },
  { pattern: /\/SULTENG\/|\/PLU\//i, label: 'DPD Sulawesi Tengah' },
]

export function inferDpdFromNomorAnggota(nomorAnggota?: string | null): string | null {
  if (!nomorAnggota) return null
  const upper = nomorAnggota.toUpperCase()
  for (const entry of DPD_CODE_MAP) {
    if (entry.pattern.test(upper)) return entry.label
  }
  return null
}

export async function lookupPublicKta(
  lookupKey: string,
): Promise<{ record: PublicVerifyResult | null; error: string | null }> {
  const key = lookupKey.trim()
  if (!key) return { record: null, error: null }
  const { data, error } = await supabase.rpc('verify_anggota_public', { lookup_key: key })
  if (error) return { record: null, error: error.message }
  const row = Array.isArray(data) ? data[0] : data
  if (!row || typeof row !== 'object') return { record: null, error: null }

  const raw = row as Record<string, unknown>
  const nomorAnggota = String(raw.nomor_anggota ?? '')
  const rawNamaDpd = typeof raw.nama_dpd === 'string' ? raw.nama_dpd.trim() : ''
  const resolvedDpd =
    (rawNamaDpd && rawNamaDpd !== '-' ? rawNamaDpd : null) ??
    inferDpdFromNomorAnggota(nomorAnggota) ??
    '-'

  return {
    record: {
      id: String(raw.id ?? ''),
      nomor_anggota: nomorAnggota,
      nama_perusahaan: String(raw.nama_perusahaan ?? ''),
      badan_usaha: typeof raw.badan_usaha === 'string' ? raw.badan_usaha : null,
      nama_dpd: resolvedDpd,
      status_keanggotaan: String(raw.status_keanggotaan ?? ''),
      tanggal_terbit_kta: typeof raw.tanggal_terbit_kta === 'string' ? raw.tanggal_terbit_kta : null,
      berlaku_sampai: typeof raw.berlaku_sampai === 'string' ? raw.berlaku_sampai : null,
      created_at: typeof raw.created_at === 'string' ? raw.created_at : null,
    },
    error: null,
  }
}
