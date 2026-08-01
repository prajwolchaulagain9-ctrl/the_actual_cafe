import { NextRequest } from 'next/server'
import { requireCanViewAnalytics, resolveBranchId, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCanViewAnalytics(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess([])

    const url = new URL(req.url)
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')
    const days = parseInt(url.searchParams.get('days') ?? '30', 10)

    const dateFilter: Record<string, unknown> = {}
    if (from) {
      dateFilter.gte = new Date(from)
    } else {
      dateFilter.gte = new Date(Date.now() - days * 86400000)
    }
    if (to) dateFilter.lte = new Date(to)
    const where: Record<string, unknown> = { cafe_id: cafeId, created_at: dateFilter }

    const orders = await db.order.findMany({ where, select: { created_at: true, grand_total: true } })

    const byDay: Record<string, { orders: number; revenue: number }> = {}
    for (const o of orders) {
      const key = new Date(o.created_at).toISOString().slice(0, 10)
      if (!byDay[key]) byDay[key] = { orders: 0, revenue: 0 }
      byDay[key].orders++
      byDay[key].revenue += Number(o.grand_total) || 0
    }

    const result = Object.entries(byDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, data]) => ({ day, ...data }))
    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}
