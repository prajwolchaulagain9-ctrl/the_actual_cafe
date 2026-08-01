import { NextRequest } from 'next/server'
import { requireCanViewAnalytics, resolveBranchId, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCanViewAnalytics(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess({ avg_rating: 0, total: 0, distribution: {} })

    const reviews = await db.review.findMany({
      where: { cafe_id: cafeId },
      select: { rating: true },
    })

    const total = reviews.length
    const avg_rating = total ? reviews.reduce((s, r) => s + r.rating, 0) / total : 0
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    for (const r of reviews) distribution[r.rating] = (distribution[r.rating] ?? 0) + 1

    return jsonSuccess({ avg_rating: Math.round(avg_rating * 100) / 100, total, distribution })
  } catch (e) {
    return handleError(e)
  }
}
