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
    const orderWhere: Record<string, unknown> = { cafe_id: cafeId }
    if (Object.keys(dateFilter).length) orderWhere.created_at = dateFilter

    const orders = await db.order.findMany({
      where: orderWhere,
      select: { waiter_id: true, grand_total: true },
    })

    const byStaff: Record<string, { orders: number; total: number }> = {}
    for (const o of orders) {
      const key = o.waiter_id ?? 'unassigned'
      if (!byStaff[key]) byStaff[key] = { orders: 0, total: 0 }
      byStaff[key].orders++
      byStaff[key].total += Number(o.grand_total) || 0
    }

    const staffIds = Object.keys(byStaff).filter(k => k !== 'unassigned')
    const staffUsers = staffIds.length
      ? await db.user.findMany({ where: { id: { in: staffIds } }, select: { id: true, name: true } })
      : []
    const nameMap = Object.fromEntries(staffUsers.map(u => [u.id, u.name]))

    const result = Object.entries(byStaff).map(([id, data]) => ({
      waiter_id: id,
      name: nameMap[id] ?? id,
      ...data,
    }))

    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}
