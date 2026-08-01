import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { emitToStaff } from '@/lib/socket-emit'
import { sendPushToRoleInCafe } from '@/lib/push'

async function escalate(req: NextRequest, params: Promise<{ id: string }>) {
  try {
    const { id } = await params
    const user = await requireUser(req)

    const notification = await db.notification.findUnique({ where: { id } })
    if (!notification) return jsonError('NOT_FOUND', 'Notification not found.', 404)

    await db.notification.update({ where: { id }, data: { escalated: true } })

    if (user.cafe_id) {
      emitToStaff(user.cafe_id, 'notification:escalated', {
        id, escalated_by: user.id, event_type: notification.event_type, title: notification.title,
      })

      // OS-level push for the escalated floor role — fire-and-forget.
      if (notification.recipient_role === 'waiter' || notification.recipient_role === 'kitchen_staff') {
        sendPushToRoleInCafe(user.cafe_id, [notification.recipient_role], {
          title: `Escalated: ${notification.title}`,
          body: notification.message,
          url: '/staff/orders',
          tag: `escalate:${notification.id}`,
          // An escalation means the first alert went unanswered, so it takes
          // the urgent channel regardless of what it escalated from.
          channel: 'urgent_service',
          eventType: 'notification:escalated',
        }).catch(() => undefined)
      }
    }

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return escalate(req, params)
}

// The client escalation timer (StaffNotificationProvider) calls PATCH.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return escalate(req, params)
}
