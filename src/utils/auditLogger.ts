import { supabase } from '../lib/supabase'

export const AUDIT_MODULES = [
  'Keanggotaan',
  'Portal Mandiri Anggota',
  'Tata Kelola DPD',
  'Helpdesk & Aspirasi',
  'Manajemen User',
  'Youth HIMKI',
  'Sistem & Backup',
] as const

export type AuditModule = (typeof AUDIT_MODULES)[number]

export interface AuditActivityParams {
  module: AuditModule
  action: string
  targetId?: string
  targetLabel: string
  details?: Record<string, unknown>
}

interface CachedActor {
  userId: string
  email: string | null
  fullName: string | null
  role: string | null
}

let cachedActor: CachedActor | null = null

/** Sinkronkan cache profil pelaku dari AuthContext agar logging tidak perlu query ulang profiles. */
export function setAuditActorCache(actor: CachedActor | null): void {
  cachedActor = actor
}

async function resolveCurrentActor(): Promise<CachedActor> {
  try {
    const { data } = await supabase.auth.getUser()
    const user = data.user
    if (!user) {
      return { userId: '', email: null, fullName: 'Sistem', role: null }
    }

    if (cachedActor && cachedActor.userId === user.id) {
      return {
        userId: user.id,
        email: user.email ?? cachedActor.email,
        fullName: cachedActor.fullName ?? user.email ?? 'Pengurus',
        role: cachedActor.role,
      }
    }

    const { data: prof } = await supabase
      .from('profiles')
      .select('full_name, role')
      .eq('id', user.id)
      .single()

    const resolved: CachedActor = {
      userId: user.id,
      email: user.email ?? null,
      fullName: (prof as { full_name?: string } | null)?.full_name ?? user.email ?? 'Pengurus',
      role: (prof as { role?: string } | null)?.role ?? null,
    }
    cachedActor = resolved
    return resolved
  } catch {
    return {
      userId: cachedActor?.userId ?? '',
      email: cachedActor?.email ?? null,
      fullName: cachedActor?.fullName ?? 'Sistem',
      role: cachedActor?.role ?? null,
    }
  }
}

/**
 * Mencatat aktivitas penting ke tabel public.audit_logs secara fire-and-forget.
 * Error ditangani secara senyap agar tidak pernah memblokir alur utama aplikasi.
 */
export async function logAuditActivity(params: AuditActivityParams): Promise<void> {
  try {
    const actor = await resolveCurrentActor()
    const summaryText = `${params.action} — ${params.targetLabel}`

    const fullPayload = {
      module: params.module,
      action: params.action,
      target_id: params.targetId ?? null,
      target_label: params.targetLabel,
      user_id: actor.userId || null,
      user_email: actor.email,
      user_name: actor.fullName,
      user_role: actor.role,
      details: params.details ?? null,
      actor_name: actor.fullName,
      summary: summaryText,
    }

    const { error } = await supabase.from('audit_logs').insert(fullPayload)
    if (!error) return

    // Fallback bila kolom legacy (actor_name / summary) tidak ada di skema audit_logs
    if (error.code === '42703' || error.message.toLowerCase().includes('column')) {
      const canonicalPayload = {
        module: params.module,
        action: params.action,
        target_id: params.targetId ?? null,
        target_label: params.targetLabel,
        user_id: actor.userId || null,
        user_email: actor.email,
        user_name: actor.fullName,
        user_role: actor.role,
        details: params.details ?? null,
      }
      const retry = await supabase.from('audit_logs').insert(canonicalPayload)
      if (!retry.error) return

      // Fallback terakhir ke skema legacy minimalis (actor_name, action, summary)
      await supabase.from('audit_logs').insert({
        actor_name: actor.fullName,
        action: params.action,
        summary: `[${params.module}] ${params.targetLabel}`,
      })
    }
  } catch {
    /* Fire-and-forget: jangan pernah memblokir aksi utama user */
  }
}
