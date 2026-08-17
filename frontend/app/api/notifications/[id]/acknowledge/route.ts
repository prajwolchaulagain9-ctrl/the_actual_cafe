import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { emitToStaff } from '@/lib/socket-emit'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireUser(req)

    const notification = await db.notification.findUnique({ where: { id } })
    if (!notification) return jsonError('NOT_FOUND', 'Notification not found.', 404)

    const updated = await db.notification.update({
      where: { id },
      data: { status: 'acknowledged', acknowledged_at: new Date(), acknowledged_by_user_id: user.id, read_at: notification.read_at ?? new Date() },
      include: { acknowledged_by_user: { select: { id: true, name: true } } },
    })

    if (user.cafe_id) {
      emitToStaff(user.cafe_id, 'notification:acknowledged', { id, acknowledged_by: user.id, event_type: notification.event_type })
    }

    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
