import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { redis } from '@/lib/redis'
import { emitToStaff } from '@/lib/socket-emit'
import { sendPushToRoleInCafe } from '@/lib/push'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const order = await db.order.findUnique({ where: { id }, include: { table: true } })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)

    const rateLimitKey = `rl:call-waiter:${order.table_id ?? id}`
    const count = await redis.incr(rateLimitKey)
    if (count === 1) await redis.expire(rateLimitKey, 60)
    if (count > 3) {
      return jsonError('RATE_LIMITED', 'Please wait before calling again.', 429)
    }

    const notification = await db.notification.create({
      data: {
        order_id: order.id,
        event_type: 'call_waiter',
        title: 'Waiter Requested',
        message: `Table ${order.table?.name ?? 'unknown'} is requesting a waiter`,
        recipient_role: 'staff',
        delivery_attempts: 1,
        last_delivery_attempt_at: new Date(),
      },
    })

    emitToStaff(order.cafe_id, 'notification:call_waiter', {
      id: notification.id,
      order_id: order.id,
      table_id: order.table_id,
      table_name: order.table?.name,
    })

    // OS-level push for waiters — fire-and-forget.
    sendPushToRoleInCafe(order.cafe_id, ['waiter', 'staff'], {
      title: 'Waiter requested',
      body: `Table ${order.table?.name ?? 'unknown'} is calling`,
      url: '/staff/orders',
      tag: `call-waiter:${order.id}`,
      // The loudest class on the native apps: bypasses Do Not Disturb, because
      // a waiter who silenced their phone still needs this.
      channel: 'urgent_service',
      eventType: 'notification:call_waiter',
    }).catch(() => undefined)

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
