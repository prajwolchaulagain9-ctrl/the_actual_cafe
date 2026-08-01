import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const cafeId = user.cafe_id
    if (!cafeId) return jsonSuccess({ today_orders: 0, completed_orders: 0, pending_orders: 0, ready_orders: 0, preparing_orders: 0, today_revenue: 0, average_ticket: 0, latest_orders: [], notes: [] })

    const now = new Date()
    const shiftStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    const orders = await db.order.findMany({
      where: { cafe_id: cafeId, created_at: { gte: shiftStart } },
      orderBy: { created_at: 'desc' },
      include: {
        waiter: { select: { name: true } },
        items: { select: { quantity: true } },
      },
    })

    const todayOrders = orders.length
    const completedOrders = orders.filter((o) => o.status === 'completed' || o.status === 'billed').length
    const pendingOrders = orders.filter((o) => o.status === 'pending' || o.status === 'confirmed').length
    const readyOrders = orders.filter((o) => o.status === 'ready' || o.status === 'served').length
    const preparingOrders = orders.filter((o) => o.status === 'preparing').length
    const todayRevenue = orders.reduce((sum, o) => sum + Number(o.grand_total), 0)
    const averageTicket = todayOrders > 0 ? todayRevenue / todayOrders : 0

    const latestOrders = orders.slice(0, 10).map((o) => ({
      id: o.id,
      created_at: o.created_at.toISOString(),
      grand_total: Number(o.grand_total),
      status: o.status,
      payment_status: o.payment_status,
      item_count: o.items.reduce((c, i) => c + i.quantity, 0),
    }))

    const noteRecords = await db.notification.findMany({
      where: { event_type: 'handoff_note', recipient_user: { cafe_id: cafeId } },
      orderBy: { created_at: 'desc' },
      take: 20,
      include: { recipient_user: { select: { name: true, role: true } } },
    })

    const notes = noteRecords.map((n) => ({
      actor_name: n.recipient_user?.name ?? null,
      actor_role: n.recipient_user?.role ?? null,
      note: n.message,
      created_at: n.created_at.toISOString(),
    }))

    return jsonSuccess({
      today_orders: todayOrders,
      completed_orders: completedOrders,
      pending_orders: pendingOrders,
      ready_orders: readyOrders,
      preparing_orders: preparingOrders,
      today_revenue: todayRevenue,
      average_ticket: averageTicket,
      latest_orders: latestOrders,
      notes,
    })
  } catch (e) {
    return handleError(e)
  }
}
