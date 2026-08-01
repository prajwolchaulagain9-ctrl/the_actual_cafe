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
    const limit = parseInt(url.searchParams.get('limit') ?? '20', 10)

    const dateFilter: Record<string, unknown> = {}
    if (from) dateFilter.gte = new Date(from)
    if (to) dateFilter.lte = new Date(to)
    const orderWhere: Record<string, unknown> = { cafe_id: cafeId }
    if (Object.keys(dateFilter).length) orderWhere.created_at = dateFilter

    const items = await db.orderItem.findMany({
      where: { order: orderWhere },
      select: { menu_item_id: true, quantity: true, subtotal: true, menu_item: { select: { name_en: true, name_ne: true } } },
    })

    const byItem: Record<string, { menu_item_id: string; name_en: string; name_ne: string; quantity: number; total: number }> = {}
    for (const i of items) {
      const key = i.menu_item_id
      const name_en = i.menu_item?.name_en ?? key
      const name_ne = i.menu_item?.name_ne ?? ''
      if (!byItem[key]) byItem[key] = { menu_item_id: key, name_en, name_ne, quantity: 0, total: 0 }
      byItem[key].quantity += i.quantity
      byItem[key].total += Number(i.subtotal) || 0
    }

    const result = Object.values(byItem)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, limit)
    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}
