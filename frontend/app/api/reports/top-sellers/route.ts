import { NextRequest } from 'next/server'
import { requireCanViewAnalytics, resolveBranchId, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCanViewAnalytics(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess([])

    const url = new URL(req.url)
    const limit = parseInt(url.searchParams.get('limit') ?? '10', 10)
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')

    const dateFilter: Record<string, unknown> = {}
    if (from) dateFilter.gte = new Date(from)
    if (to) dateFilter.lte = new Date(to)
    const orderWhere: Record<string, unknown> = { cafe_id: cafeId }
    if (Object.keys(dateFilter).length) orderWhere.created_at = dateFilter

    const items = await db.orderItem.findMany({
      where: { order: orderWhere },
      select: { menu_item_id: true, quantity: true, subtotal: true, menu_item: { select: { name_en: true } } },
    })

    const byItem: Record<string, { menu_item_id: string; name: string; qty_sold: number; revenue: number }> = {}
    for (const i of items) {
      const key = i.menu_item_id
      const name = i.menu_item?.name_en ?? key
      if (!byItem[key]) byItem[key] = { menu_item_id: key, name, qty_sold: 0, revenue: 0 }
      byItem[key].qty_sold += i.quantity
      byItem[key].revenue += Number(i.subtotal) || 0
    }

    const result = Object.values(byItem)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, limit)
    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}
