import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const admin = await requirePlatformAdmin(req)
    const cafe = await db.cafe.findUnique({ where: { id } })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)

    const updated = await db.cafe.update({ where: { id }, data: { is_active: !cafe.is_active } })

    await writeAuditLog({
      request: req, action: 'platform.cafe_toggle', status: 'success',
      actor_id: admin.id, actor_role: admin.role,
      resource_type: 'cafe', resource_id: id,
      old_value: { is_active: cafe.is_active },
      new_value: { is_active: updated.is_active },
    })

    return jsonSuccess({ is_active: updated.is_active })
  } catch (e) {
    return handleError(e)
  }
}
