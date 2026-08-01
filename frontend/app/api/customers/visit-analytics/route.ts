import { NextRequest } from 'next/server'
import { requireStaff, resolveBranchId, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess({ range_days: 7, total_visits: 0, today_visits: 0, unique_customers: 0, active_customers: 0, returning_customers: 0, daily: [] })

    const url = new URL(req.url)
    const days = parseInt(url.searchParams.get('days') ?? '7', 10)
    const since = new Date(Date.now() - days * 86400000)
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0)

    // Get orders in range (proxy for visits)
    const orders = await db.order.findMany({
      where: { cafe_id: cafeId, created_at: { gte: since } },
      select: { customer_user_id: true, customer_phone: true, created_at: true },
    })

    // Today's orders
    const todayOrders = orders.filter(o => new Date(o.created_at) >= todayStart)

    // Unique customers by phone or user_id
    const allCustomerKeys = new Set(orders.map(o => o.customer_user_id || o.customer_phone || 'anonymous'))
    const todayCustomerKeys = new Set(todayOrders.map(o => o.customer_user_id || o.customer_phone || 'anonymous'))

    // Returning = ordered more than once in range
    const visitCountMap: Record<string, number> = {}
    for (const o of orders) {
      const key = o.customer_user_id || o.customer_phone || 'anonymous'
      visitCountMap[key] = (visitCountMap[key] ?? 0) + 1
    }
    const returning = Object.values(visitCountMap).filter(c => c > 1).length

    // Daily breakdown
    const dailyMap: Record<string, { visits: number; customers: Set<string> }> = {}
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000)
      dailyMap[d.toISOString().slice(0, 10)] = { visits: 0, customers: new Set() }
    }
    for (const o of orders) {
      const key = new Date(o.created_at).toISOString().slice(0, 10)
      if (dailyMap[key]) {
        dailyMap[key].visits++
        dailyMap[key].customers.add(o.customer_user_id || o.customer_phone || 'anonymous')
      }
    }
    const daily = Object.entries(dailyMap).map(([day, data]) => ({
      day,
      visits: data.visits,
      unique_customers: data.customers.size,
    }))

    return jsonSuccess({
      range_days: days,
      total_visits: orders.length,
      today_visits: todayOrders.length,
      unique_customers: allCustomerKeys.size,
      active_customers: todayCustomerKeys.size,
      returning_customers: returning,
      daily,
    })
  } catch (e) {
    return handleError(e)
  }
}
