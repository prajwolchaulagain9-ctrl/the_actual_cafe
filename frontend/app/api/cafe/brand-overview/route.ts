import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('NOT_FOUND', 'No cafe associated.', 404)
    const cafe = await db.cafe.findUnique({ where: { id: user.cafe_id } })
    if (!cafe || !cafe.brand_id) return jsonError('NOT_FOUND', 'Brand not found.', 404)

    const brandCafes = await db.cafe.findMany({ where: { brand_id: cafe.brand_id }, select: { id: true } })
    const cafeIds = brandCafes.map(c => c.id)

    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const yesterdayStart = new Date(todayStart.getTime() - 86400000)
    const sevenDaysAgo = new Date(todayStart.getTime() - 7 * 86400000)

    const [totalOrders, totalRevAgg, todayOrdersList, yesterdayOrdersList, pendingOrders, totalCustomers, weekOrders] = await Promise.all([
      db.order.count({ where: { cafe_id: { in: cafeIds } } }),
      db.order.aggregate({ _sum: { grand_total: true }, where: { cafe_id: { in: cafeIds }, payment_status: 'paid' } }),
      db.order.findMany({ where: { cafe_id: { in: cafeIds }, created_at: { gte: todayStart } }, select: { grand_total: true } }),
      db.order.findMany({ where: { cafe_id: { in: cafeIds }, created_at: { gte: yesterdayStart, lt: todayStart } }, select: { grand_total: true } }),
      db.order.count({ where: { cafe_id: { in: cafeIds }, status: { in: ['pending', 'preparing'] } } }),
      db.customer.count({ where: { cafe_id: { in: cafeIds } } }),
      db.order.findMany({ where: { cafe_id: { in: cafeIds }, created_at: { gte: sevenDaysAgo } }, select: { created_at: true, grand_total: true } }),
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
      sparkByDay[d.toISOString().slice(0, 10)] = { orders: 0, revenue: 0 }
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
      top_item_today: null,
    })
  } catch (e) {
    return handleError(e)
  }
}
