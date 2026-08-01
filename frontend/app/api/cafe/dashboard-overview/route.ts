import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const cafeId = user.cafe_id
    if (!cafeId) return jsonError('NOT_FOUND', 'No cafe associated.', 404)

    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const yesterdayStart = new Date(todayStart.getTime() - 86400000)
    const sevenDaysAgo = new Date(todayStart.getTime() - 7 * 86400000)

    const [
      totalOrders,
      totalRevAgg,
      todayOrdersList,
      yesterdayOrdersList,
      pendingOrders,
      totalCustomers,
      weekOrders,
      todayItems,
    ] = await Promise.all([
      db.order.count({ where: { cafe_id: cafeId } }),
      db.order.aggregate({ _sum: { grand_total: true }, where: { cafe_id: cafeId, payment_status: 'paid' } }),
      db.order.findMany({ where: { cafe_id: cafeId, created_at: { gte: todayStart } }, select: { grand_total: true } }),
      db.order.findMany({ where: { cafe_id: cafeId, created_at: { gte: yesterdayStart, lt: todayStart } }, select: { grand_total: true } }),
      db.order.count({ where: { cafe_id: cafeId, status: { in: ['pending', 'preparing'] } } }),
      db.customer.count({ where: { cafe_id: cafeId } }),
      db.order.findMany({ where: { cafe_id: cafeId, created_at: { gte: sevenDaysAgo } }, select: { created_at: true, grand_total: true } }),
      db.orderItem.findMany({
        where: { order: { cafe_id: cafeId, created_at: { gte: todayStart } } },
        select: { menu_item_id: true, quantity: true, menu_item: { select: { name_en: true } } },
      }),
    ])

    const today_orders = todayOrdersList.length
    const today_revenue = todayOrdersList.reduce((s, o) => s + (Number(o.grand_total) || 0), 0)
    const yesterday_orders = yesterdayOrdersList.length
    const yesterday_revenue = yesterdayOrdersList.reduce((s, o) => s + (Number(o.grand_total) || 0), 0)
    const total_revenue = Number(totalRevAgg._sum.grand_total ?? 0)
    const avg_order_value = totalOrders > 0 ? total_revenue / totalOrders : 0

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    const sparkByDay: Record<string, { orders: number; revenue: number }> = {}
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayStart.getTime() - i * 86400000)
      const key = d.toISOString().slice(0, 10)
      sparkByDay[key] = { orders: 0, revenue: 0 }
    }
    for (const o of weekOrders) {
      const key = new Date(o.created_at).toISOString().slice(0, 10)
      if (sparkByDay[key]) {
        sparkByDay[key].orders++
        sparkByDay[key].revenue += Number(o.grand_total) || 0
      }
    }
    const sparkline = Object.entries(sparkByDay).map(([date, data]) => ({
      day: dayNames[new Date(date).getDay()],
      date,
      ...data,
    }))

    let top_item_today: { name: string; qty: number } | null = null
    if (todayItems.length > 0) {
      const byItem: Record<string, { name: string; qty: number }> = {}
      for (const i of todayItems) {
        const key = i.menu_item_id
        if (!byItem[key]) byItem[key] = { name: i.menu_item?.name_en ?? key, qty: 0 }
        byItem[key].qty += i.quantity
      }
      const sorted = Object.values(byItem).sort((a, b) => b.qty - a.qty)
      top_item_today = sorted[0] ?? null
    }

    return jsonSuccess({
      total_orders: totalOrders,
      today_orders,
      today_revenue,
      yesterday_orders,
      yesterday_revenue,
      pending_orders: pendingOrders,
      total_revenue,
      avg_order_value: Math.round(avg_order_value * 100) / 100,
      total_customers: totalCustomers,
      sparkline,
      top_item_today,
    })
  } catch (e) {
    return handleError(e)
  }
}
