import { supabase } from './supabase'

export const BACKUP_TABLES = ['dpd', 'anggota', 'youth_members', 'tiket_aspirasi'] as const
export type BackupTableName = (typeof BACKUP_TABLES)[number]

export const BACKUP_TABLE_LABELS: Record<BackupTableName, string> = {
  dpd: 'Data 18 DPD Wilayah',
  anggota: 'Database Anggota HIMKI',
  youth_members: 'Direktori Youth HIMKI',
  tiket_aspirasi: 'Tiket Helpdesk & Aspirasi',
}

export interface FullBackupPayload {
  app: string
  schema_version: string
  exported_at: string
  exported_at_wib: string
  exported_by: {
    email: string | null
    full_name: string | null
    role: string | null
  }
  counts: Record<BackupTableName, number>
  warnings?: string[]
  tables: Record<BackupTableName, Record<string, unknown>[]>
}

export interface ParsedBackupPreview {
  payload: FullBackupPayload
  counts: Record<BackupTableName, number>
  totalRows: number
  exportedAtLabel: string
  exportedByLabel: string
}

export interface RestoreProgress {
  table: BackupTableName
  tableLabel: string
  doneInTable: number
  totalInTable: number
  overallDone: number
  overallTotal: number
}

export interface RestoreSummary {
  restored: Record<BackupTableName, number>
  skippedTables: string[]
  totalRestored: number
}

export function isSuperadminRole(role?: string | null): boolean {
  if (!role) return false
  const normalized = role.trim().toLowerCase()
  return (
    normalized === 'superadmin_dpp' ||
    normalized === 'superadmin' ||
    normalized === 'superadmin_it'
  )
}

function formatWibParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return {
    day: get('day'),
    month: get('month'),
    year: get('year'),
    hour: get('hour'),
    minute: get('minute'),
  }
}

async function fetchAllRowsFromTable(
  table: BackupTableName,
): Promise<{ rows: Record<string, unknown>[]; warning?: string }> {
  const pageSize = 1000
  const all: Record<string, unknown>[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .range(from, from + pageSize - 1)

    if (error) {
      const msg = error.message.toLowerCase()
      if (
        error.code === '42P01' ||
        msg.includes('does not exist') ||
        msg.includes('relation')
      ) {
        return {
          rows: [],
          warning: `Tabel "${table}" belum tersedia di database dan dilewati.`,
        }
      }
      throw new Error(`Gagal membaca tabel ${table}: ${error.message}`)
    }

    const batch = (data ?? []) as Record<string, unknown>[]
    all.push(...batch)
    if (batch.length < pageSize) break
    from += pageSize
  }

  return { rows: all }
}

export async function exportFullBackupJson(actor: {
  email?: string | null
  full_name?: string | null
  role?: string | null
}): Promise<{ filename: string; counts: Record<BackupTableName, number>; warnings: string[] }> {
  const warnings: string[] = []
  const tables: Record<BackupTableName, Record<string, unknown>[]> = {
    dpd: [],
    anggota: [],
    youth_members: [],
    tiket_aspirasi: [],
  }

  for (const table of BACKUP_TABLES) {
    const res = await fetchAllRowsFromTable(table)
    tables[table] = res.rows
    if (res.warning) warnings.push(res.warning)
  }

  const now = new Date()
  const p = formatWibParts(now)
  const exportedAtWib = `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute} WIB`

  const counts: Record<BackupTableName, number> = {
    dpd: tables.dpd.length,
    anggota: tables.anggota.length,
    youth_members: tables.youth_members.length,
    tiket_aspirasi: tables.tiket_aspirasi.length,
  }

  const payload: FullBackupPayload = {
    app: 'CMS Anggota HIMKI (anggota.himki.id)',
    schema_version: '1.0',
    exported_at: now.toISOString(),
    exported_at_wib: exportedAtWib,
    exported_by: {
      email: actor.email ?? null,
      full_name: actor.full_name ?? null,
      role: actor.role ?? null,
    },
    counts,
    ...(warnings.length > 0 ? { warnings } : {}),
    tables,
  }

  const filename = `HIMKI_Full_Backup_${p.year}-${p.month}-${p.day}_${p.hour}${p.minute}.json`
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)

  return { filename, counts, warnings }
}

export function parseBackupJson(text: string): {
  preview: ParsedBackupPreview | null
  error: string | null
} {
  try {
    const raw = JSON.parse(text) as Partial<FullBackupPayload>
    if (!raw || typeof raw !== 'object' || !raw.tables || typeof raw.tables !== 'object') {
      return {
        preview: null,
        error: 'Struktur file JSON tidak valid. Pastikan file berasal dari fitur Export Full Backup HIMKI.',
      }
    }

    const tablesRaw = raw.tables as Record<string, unknown>
    const normalizedTables: Record<BackupTableName, Record<string, unknown>[]> = {
      dpd: [],
      anggota: [],
      youth_members: [],
      tiket_aspirasi: [],
    }

    let hasAnyRecognizedArray = false
    for (const table of BACKUP_TABLES) {
      const val = tablesRaw[table]
      if (val !== undefined) {
        if (!Array.isArray(val)) {
          return {
            preview: null,
            error: `Format data tabel "${table}" pada file backup tidak valid (harus berupa daftar/array).`,
          }
        }
        hasAnyRecognizedArray = true
        normalizedTables[table] = val.filter(
          (row): row is Record<string, unknown> => Boolean(row && typeof row === 'object' && !Array.isArray(row)),
        )
      }
    }

    if (!hasAnyRecognizedArray) {
      return {
        preview: null,
        error: 'Tidak ditemukan tabel HIMKI yang dikenali (dpd, anggota, youth_members, tiket_aspirasi).',
      }
    }

    const counts: Record<BackupTableName, number> = {
      dpd: normalizedTables.dpd.length,
      anggota: normalizedTables.anggota.length,
      youth_members: normalizedTables.youth_members.length,
      tiket_aspirasi: normalizedTables.tiket_aspirasi.length,
    }
    const totalRows =
      counts.dpd + counts.anggota + counts.youth_members + counts.tiket_aspirasi

    if (totalRows === 0) {
      return {
        preview: null,
        error: 'File backup valid tetapi tidak berisi baris data untuk dipulihkan.',
      }
    }

    const payload: FullBackupPayload = {
      app: typeof raw.app === 'string' ? raw.app : 'CMS Anggota HIMKI',
      schema_version: typeof raw.schema_version === 'string' ? raw.schema_version : '1.0',
      exported_at: typeof raw.exported_at === 'string' ? raw.exported_at : '',
      exported_at_wib:
        typeof raw.exported_at_wib === 'string'
          ? raw.exported_at_wib
          : typeof raw.exported_at === 'string'
            ? raw.exported_at
            : 'Tidak diketahui',
      exported_by: {
        email: raw.exported_by?.email ?? null,
        full_name: raw.exported_by?.full_name ?? null,
        role: raw.exported_by?.role ?? null,
      },
      counts,
      tables: normalizedTables,
    }

    const exportedByLabel =
      payload.exported_by.full_name || payload.exported_by.email || 'Superadmin'

    return {
      preview: {
        payload,
        counts,
        totalRows,
        exportedAtLabel: payload.exported_at_wib,
        exportedByLabel,
      },
      error: null,
    }
  } catch {
    return {
      preview: null,
      error: 'File tidak dapat dibaca sebagai JSON. Pastikan Anda memilih file .json hasil backup.',
    }
  }
}

function cleanRowForUpsert(
  table: BackupTableName,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const copy = { ...row }
  // Hapus objek relasi bersarang bila pernah ikut terserialisasi
  if (table === 'anggota' || table === 'tiket_aspirasi') {
    delete copy.dpd
  }
  if (table === 'tiket_aspirasi') {
    delete copy.anggota
  }
  return copy
}

export async function restoreFullBackup(
  payload: FullBackupPayload,
  onProgress?: (progress: RestoreProgress) => void,
): Promise<RestoreSummary> {
  const BATCH_SIZE = 100
  const restored: Record<BackupTableName, number> = {
    dpd: 0,
    anggota: 0,
    youth_members: 0,
    tiket_aspirasi: 0,
  }
  const skippedTables: string[] = []

  const overallTotal = BACKUP_TABLES.reduce((sum, t) => sum + payload.tables[t].length, 0)
  let overallDone = 0

  // Urutan aman sesuai relasi Foreign Key: dpd -> anggota -> youth_members -> tiket_aspirasi
  for (const table of BACKUP_TABLES) {
    const rows = payload.tables[table]
    if (rows.length === 0) continue

    const tableLabel = BACKUP_TABLE_LABELS[table]
    let doneInTable = 0

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE).map((r) => cleanRowForUpsert(table, r))
      const { error } = await supabase.from(table).upsert(batch, { onConflict: 'id' })

      if (error) {
        const msg = error.message.toLowerCase()
        if (error.code === '42P01' || msg.includes('does not exist')) {
          skippedTables.push(table)
          break
        }
        throw new Error(
          `Gagal memulihkan tabel "${tableLabel}" (batch ${i + 1}–${Math.min(i + BATCH_SIZE, rows.length)}): ${error.message}`,
        )
      }

      doneInTable += batch.length
      overallDone += batch.length
      restored[table] = doneInTable

      onProgress?.({
        table,
        tableLabel,
        doneInTable,
        totalInTable: rows.length,
        overallDone,
        overallTotal,
      })
    }
  }

  return {
    restored,
    skippedTables,
    totalRestored:
      restored.dpd + restored.anggota + restored.youth_members + restored.tiket_aspirasi,
  }
}
