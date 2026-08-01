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

    const dateFilter: Record<string, unknown> = {}
    if (from) dateFilter.gte = new Date(from)
    if (to) dateFilter.lte = new Date(to)
    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (Object.keys(dateFilter).length) where.created_at = dateFilter

    const orders = await db.order.findMany({
      where,
      select: { payment_method: true, grand_total: true },
    })

    const byMethod: Record<string, { orders: number; total: number }> = {}
    for (const o of orders) {
      const method = o.payment_method ?? 'unknown'
      if (!byMethod[method]) byMethod[method] = { orders: 0, total: 0 }
      byMethod[method].orders++
      byMethod[method].total += Number(o.grand_total) || 0
    }

    const result = Object.entries(byMethod).map(([payment_method, data]) => ({ payment_method, ...data }))
    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}
