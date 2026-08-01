import { NextRequest } from 'next/server'
import { requireCanViewAnalytics, resolveBranchId, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCanViewAnalytics(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess([])

    const items = await db.inventory.findMany({
      where: { cafe_id: cafeId },
      select: { id: true, name: true, unit: true, current_stock: true, min_threshold: true },
    })

    const alerts = items
      .filter(i => {
        const stock = Number(i.current_stock) || 0
        const threshold = Number(i.min_threshold) || 0
        return stock <= threshold
      })
      .map(i => ({
        id: i.id,
        name: i.name,
        unit: i.unit,
        current_stock: Number(i.current_stock) || 0,
        min_threshold: Number(i.min_threshold) || 0,
      }))

    return jsonSuccess(alerts)
  } catch (e) {
    return handleError(e)
  }
}
