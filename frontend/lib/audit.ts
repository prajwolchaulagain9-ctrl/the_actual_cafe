import { db } from '@/lib/db'
import { Prisma } from '@prisma/client'
import { NextRequest } from 'next/server'

interface AuditPayload {
  request?: NextRequest | null
  action: string
  status?: 'success' | 'failure'
  actor_id?: string | null
  actor_role?: string | null
  resource_type?: string | null
  resource_id?: string | null
  old_value?: Record<string, unknown> | null
  new_value?: Record<string, unknown> | null
}

function getClientIp(request?: NextRequest | null): string | null {
  if (!request) return null
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? request.headers.get('x-real-ip')
    ?? null
}

export async function writeAuditLog(payload: AuditPayload) {
  try {
    await db.auditLog.create({
      data: {
        actor_id: payload.actor_id ?? null,
        actor_role: payload.actor_role ?? null,
        action: payload.action,
        resource_type: payload.resource_type ?? null,
        resource_id: payload.resource_id ?? null,
        old_value: (payload.old_value ?? undefined) as Prisma.InputJsonValue | undefined,
        new_value: (payload.new_value ?? undefined) as Prisma.InputJsonValue | undefined,
        actor_ip: getClientIp(payload.request),
        actor_user_agent: payload.request?.headers.get('user-agent')?.slice(0, 255) ?? null,
        status: payload.status ?? 'success',
      },
    })
  } catch (e) {
    console.error('[AUDIT] Failed to write log:', e)
  }
}
