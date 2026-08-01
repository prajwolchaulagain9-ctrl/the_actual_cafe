import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireCafeManager(req)
    if (id === user.id) return jsonError('FORBIDDEN', 'You cannot deactivate yourself.', 400)

    const staff = await db.user.findUnique({ where: { id } })
    if (!staff || staff.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Staff not found.', 404)

    const updated = await db.user.update({ where: { id }, data: { is_active: false } })

    await writeAuditLog({
      request: req, action: 'staff.deactivate', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: id,
      new_value: { is_active: false },
    })

    return jsonSuccess({ is_active: updated.is_active })
  } catch (e) {
    return handleError(e)
  }
}
