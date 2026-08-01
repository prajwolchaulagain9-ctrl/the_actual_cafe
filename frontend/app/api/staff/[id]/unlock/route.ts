import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireCafeManager(req)
    const staff = await db.user.findUnique({ where: { id } })
    if (!staff || staff.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Staff not found.', 404)

    const updated = await db.user.update({
      where: { id },
      data: { failed_login_attempts: 0, locked_until: null, is_active: true },
    })

    await writeAuditLog({
      request: req, action: 'staff.unlock', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: id,
    })

    return jsonSuccess({ success: true, failed_login_attempts: updated.failed_login_attempts })
  } catch (e) {
    return handleError(e)
  }
}
