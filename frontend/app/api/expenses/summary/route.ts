import { NextRequest } from 'next/server'
import { requireCanViewAnalytics, resolveBranchId, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCanViewAnalytics(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess({ total: 0, by_category: [] })

    const url = new URL(req.url)
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')

    const dateFilter: Record<string, unknown> = {}
    if (from) dateFilter.gte = new Date(from)
    if (to) dateFilter.lte = new Date(to)
    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (Object.keys(dateFilter).length) where.expense_date = dateFilter

    const expenses = await db.expense.findMany({ where, select: { category: true, amount: true } })

    const total = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0)
    const byCategory: Record<string, number> = {}
    for (const e of expenses) {
      const cat = e.category ?? 'uncategorized'
      byCategory[cat] = (byCategory[cat] ?? 0) + (Number(e.amount) || 0)
    }

    return jsonSuccess({
      total,
      by_category: Object.entries(byCategory).map(([category, amount]) => ({ category, amount })),
    })
  } catch (e) {
    return handleError(e)
  }
}
