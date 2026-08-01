import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({ can_view_analytics: z.boolean() })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireCafeManager(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const staff = await db.user.findUnique({ where: { id } })
    if (!staff || staff.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Staff not found.', 404)

    const updated = await db.user.update({
      where: { id },
      data: { can_view_analytics: parsed.data.can_view_analytics },
    })

    await writeAuditLog({
      request: req, action: 'staff.analytics_permission', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: id,
      new_value: { can_view_analytics: parsed.data.can_view_analytics },
    })

    return jsonSuccess({ can_view_analytics: updated.can_view_analytics })
  } catch (e) {
    return handleError(e)
  }
}
