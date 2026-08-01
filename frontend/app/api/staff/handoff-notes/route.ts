import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const CreateSchema = z.object({ note: z.string().min(1).max(500) })

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const cafeId = user.cafe_id
    if (!cafeId) return jsonSuccess([])

    const noteRecords = await db.notification.findMany({
      where: { event_type: 'handoff_note', recipient_user: { cafe_id: cafeId } },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: { recipient_user: { select: { name: true, role: true } } },
    })

    const notes = noteRecords.map((n) => ({
      actor_name: n.recipient_user?.name ?? null,
      actor_role: n.recipient_user?.role ?? null,
      note: n.message,
      created_at: n.created_at.toISOString(),
    }))

    return jsonSuccess(notes)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('FORBIDDEN', 'No cafe.', 403)
    const body = await req.json()
    const parsed = CreateSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    await db.notification.create({
      data: {
        recipient_user_id: user.id,
        event_type: 'handoff_note',
        title: 'Shift Handoff Note',
        message: parsed.data.note,
        status: 'delivered',
        delivered_at: new Date(),
      },
    })

    const now = new Date()
    const shiftStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    const orders = await db.order.findMany({
      where: { cafe_id: user.cafe_id, created_at: { gte: shiftStart } },
      orderBy: { created_at: 'desc' },
      include: {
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
      where: { event_type: 'handoff_note', recipient_user: { cafe_id: user.cafe_id } },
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
    }, 201)
  } catch (e) {
    return handleError(e)
  }
}
