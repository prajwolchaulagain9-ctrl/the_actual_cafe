import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({ days: z.number().int().optional(), tier: z.string().optional() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const admin = await requirePlatformAdmin(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const cafe = await db.cafe.findUnique({ where: { id } })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)

    const data: Record<string, unknown> = {}
    if (parsed.data.tier) data.plan_tier = parsed.data.tier
    if (parsed.data.days !== undefined && parsed.data.days > 0) {
      const base = cafe.plan_expires_at && cafe.plan_expires_at > new Date() ? cafe.plan_expires_at : new Date()
      data.plan_expires_at = new Date(base.getTime() + parsed.data.days * 86400000)
      data.is_active = true
    }

    const updated = await db.cafe.update({ where: { id }, data })

    await writeAuditLog({
      request: req, action: 'platform.cafe_recharge', status: 'success',
      actor_id: admin.id, actor_role: admin.role,
      resource_type: 'cafe', resource_id: id,
      old_value: { plan_tier: cafe.plan_tier, plan_expires_at: cafe.plan_expires_at },
      new_value: { plan_tier: updated.plan_tier, plan_expires_at: updated.plan_expires_at, days: parsed.data.days },
    })

    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
