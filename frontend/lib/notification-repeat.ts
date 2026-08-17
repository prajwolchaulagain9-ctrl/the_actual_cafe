import { db } from '@/lib/db'
import { sendPushToRoleInCafe } from '@/lib/push'

export async function dispatchDueWaiterCalls(cafeId?: string) {
  const dueBefore = new Date(Date.now() - 30_000)
  const rows = await db.notification.findMany({
    where: {
      event_type: 'call_waiter', acknowledged_at: null, delivery_attempts: { lt: 3 },
      OR: [{ last_delivery_attempt_at: null }, { last_delivery_attempt_at: { lte: dueBefore } }],
      ...(cafeId ? { order: { cafe_id: cafeId } } : {}),
    },
    include: { order: { include: { table: true } } }, take: 100,
  })
  for (const row of rows) {
    if (!row.order) continue
    const claimed = await db.notification.updateMany({ where: { id: row.id, acknowledged_at: null, delivery_attempts: row.delivery_attempts }, data: { delivery_attempts: { increment: 1 }, last_delivery_attempt_at: new Date(), escalated: row.delivery_attempts >= 1 } })
    if (!claimed.count) continue
    await sendPushToRoleInCafe(row.order.cafe_id, ['waiter', 'staff'], { title: row.delivery_attempts >= 1 ? `Still waiting: ${row.title}` : row.title, body: row.message, url: '/alerts', tag: `call-waiter:${row.id}`, channel: 'urgent_service', eventType: 'notification:call_waiter' })
  }
}
