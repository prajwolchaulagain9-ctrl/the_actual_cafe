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

    const orders = await db.order.findMany({ where, select: { created_at: true } })

    const hourCounts = Array(24).fill(0)
    for (const o of orders) {
      const d = new Date(o.created_at)
      hourCounts[d.getHours()]++
    }

    const result = hourCounts.map((orders, hour) => ({ hour, orders }))
    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}
