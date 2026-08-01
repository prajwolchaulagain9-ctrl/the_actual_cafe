import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { syncPlanStatus } from '@/lib/plan-utils'

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin(req)

    const [totalCafes, activeCafes, totalUsers, totalOrders, pendingRequests, revenue] = await Promise.all([
      db.cafe.count(),
      db.cafe.count({ where: { is_active: true } }),
      db.user.count(),
      db.order.count(),
      db.cafeRequest.count({ where: { status: 'pending' } }),
      db.order.aggregate({ _sum: { grand_total: true }, where: { payment_status: 'paid' } }),
    ])

    const expiredCafes = await db.cafe.findMany({
      where: { plan_expires_at: { lt: new Date() }, is_active: true },
      select: { id: true, is_active: true, plan_expires_at: true },
    })

    for (const cafe of expiredCafes) {
      if (syncPlanStatus(cafe)) {
        await db.cafe.update({ where: { id: cafe.id }, data: { is_active: false } })
      }
    }

    return jsonSuccess({
      total_cafes: totalCafes,
      active_cafes: activeCafes,
      total_users: totalUsers,
      total_orders: totalOrders,
      total_revenue: Number(revenue._sum.grand_total ?? 0),
      pending_requests: pendingRequests,
      expired_cafes: expiredCafes.length,
    })
  } catch (e) {
    return handleError(e)
  }
}
