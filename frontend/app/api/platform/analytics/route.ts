import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin(req)
    const { searchParams } = new URL(req.url)
    const dateFrom = searchParams.get('date_from')
    const dateTo = searchParams.get('date_to')

    const dateFilter: { created_at?: { gte?: Date; lte?: Date } } = {}
    if (dateFrom || dateTo) {
      dateFilter.created_at = {}
      if (dateFrom) dateFilter.created_at.gte = new Date(dateFrom)
      if (dateTo) dateFilter.created_at.lte = new Date(dateTo)
    }

    const [totalCafes, activeCafes, totalUsers, orderAgg, usersByRole, dailyOrders] = await Promise.all([
      db.cafe.count(),
      db.cafe.count({ where: { is_active: true } }),
      db.user.count(),
      db.order.aggregate({ _sum: { grand_total: true }, _count: { id: true }, _avg: { grand_total: true }, where: dateFilter }),
      db.user.groupBy({ by: ['role'], _count: { id: true } }),
      db.order.findMany({
        where: dateFilter,
        select: { created_at: true, grand_total: true },
        orderBy: { created_at: 'asc' },
      }),
    ])

    const totalRevenue = Number(orderAgg._sum.grand_total ?? 0)
    const totalOrders = orderAgg._count.id
    const avgOrderValue = Number(orderAgg._avg.grand_total ?? 0)

    const roleMap: Record<string, number> = {}
    for (const r of usersByRole) roleMap[r.role] = r._count.id

    // Build daily trend
    const trendMap = new Map<string, { orders: number; revenue: number }>()
    for (const o of dailyOrders) {
      const day = o.created_at.toISOString().slice(0, 10)
      const entry = trendMap.get(day) ?? { orders: 0, revenue: 0 }
      entry.orders++
      entry.revenue += Number(o.grand_total)
      trendMap.set(day, entry)
    }
    const daily_trend = Array.from(trendMap.entries()).map(([day, v]) => ({ day, ...v }))

    return jsonSuccess({
      total_cafes: totalCafes,
      active_cafes: activeCafes,
      total_users: totalUsers,
      users_by_role: roleMap,
      total_revenue: totalRevenue,
      total_orders: totalOrders,
      avg_order_value: avgOrderValue,
      avg_revenue_per_cafe: totalCafes ? totalRevenue / totalCafes : 0,
      avg_orders_per_cafe: totalCafes ? totalOrders / totalCafes : 0,
      daily_trend,
      cafe_comparison: [],
    })
  } catch (e) {
    return handleError(e)
  }
}
