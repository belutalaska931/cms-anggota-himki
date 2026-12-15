import { supabase } from '../lib/supabase'
import type { UserRole } from '../types'

/**
 * Verifikasi ulang sesi & peran user aktif langsung ke tabel profiles sebelum
 * mengeksekusi operasi sensitif / destruktif (defense-in-depth di atas RLS Supabase).
 */
export async function verifyActiveSessionRole(
  allowedRoles: readonly UserRole[],
): Promise<{ ok: true; userId: string; role: UserRole } | { ok: false; message: string }> {
  try {
    const { data: userData, error: authErr } = await supabase.auth.getUser()
    if (authErr || !userData.user) {
      return {
        ok: false,
        message: 'Sesi login Anda telah berakhir. Silakan masuk kembali.',
      }
    }

    const { data: prof, error: profErr } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .single()

    if (profErr || !prof) {
      return {
        ok: false,
        message: 'Tidak dapat memverifikasi hak akses akun Anda saat ini.',
      }
    }

    const liveRole = (prof as { role?: UserRole }).role
    if (!liveRole || !allowedRoles.includes(liveRole)) {
      return {
        ok: false,
        message: 'Akses ditolak. Akun Anda tidak memiliki wewenang untuk tindakan ini.',
      }
    }

    return { ok: true, userId: userData.user.id, role: liveRole }
  } catch {
    return {
      ok: false,
      message: 'Gagal memverifikasi sesi keamanan. Periksa koneksi internet Anda.',
    }
  }
}

/**
 * Sanitasi pesan error database/server agar tidak membocorkan nama tabel,
 * kolom, constraint SQL, atau kebijakan RLS mentah ke pengguna.
 */
export function sanitizeUserError(
  err: unknown,
  fallback = 'Terjadi kesalahan saat memproses permintaan. Silakan coba lagi.',
): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : ''
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : typeof err === 'string'
          ? err
          : ''

  const lower = rawMessage.toLowerCase()

  if (
    code === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('permission denied') ||
    lower.includes('not authorized') ||
    lower.includes('forbidden')
  ) {
    return 'Akses ditolak. Anda tidak memiliki izin untuk melakukan tindakan ini.'
  }

  if (code === '23505' || lower.includes('duplicate key') || lower.includes('unique constraint')) {
    return 'Data yang dimasukkan sudah terdaftar (duplikat). Periksa kembali isian Anda.'
  }

  if (code === '23503' || lower.includes('foreign key constraint')) {
    return 'Data ini masih terhubung dengan catatan lain dan tidak dapat diproses.'
  }

  if (code === '23502' || lower.includes('null value in column')) {
    return 'Masih ada kolom wajib yang belum terisi lengkap.'
  }

  if (code === '22P02' || lower.includes('invalid input syntax')) {
    return 'Format data yang dimasukkan tidak valid.'
  }

  if (
    lower.includes('jwt expired') ||
    lower.includes('invalid jwt') ||
    lower.includes('session_not_found') ||
    lower.includes('auth session missing')
  ) {
    return 'Sesi login Anda telah berakhir. Silakan masuk kembali.'
  }

  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network')) {
    return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'
  }

  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Tunggu beberapa saat lalu coba lagi.'
  }

  // Jangan teruskan pesan mentah yang mengandung detail internal SQL / Postgres / skema
  const looksInternal =
    /\b(relation|column|constraint|violates|pgrst\d*|syntax error|pg_|public\.|schema|sqlstate)\b/i.test(
      rawMessage,
    )
  if (!rawMessage || looksInternal) {
    return fallback
  }

  return rawMessage
}
