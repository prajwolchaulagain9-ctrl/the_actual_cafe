import { NextRequest } from 'next/server'
import { requireCanViewAnalytics, resolveBranchId, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCanViewAnalytics(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'No cafe', 400)

    const url = new URL(req.url)
    const type = url.searchParams.get('report') ?? url.searchParams.get('type') ?? 'orders'
    const from = url.searchParams.get('from') ?? url.searchParams.get('date_from')
    const to = url.searchParams.get('to') ?? url.searchParams.get('date_to')

    const dateFilter: Record<string, unknown> = {}
    if (from) dateFilter.gte = new Date(from)
    if (to) dateFilter.lte = new Date(to)
    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (Object.keys(dateFilter).length) where.created_at = dateFilter

    let csvRows: string[] = []
    const filename = `${type}-export.csv`

    if (type === 'orders') {
      const orders = await db.order.findMany({
        where,
        include: { items: true },
        orderBy: { created_at: 'desc' },
      })
      csvRows = [
        'id,created_at,status,payment_method,subtotal,grand_total,items_count',
        ...orders.map(o =>
          `${o.id},${o.created_at.toISOString()},${o.status},${o.payment_method ?? ''},${o.subtotal ?? ''},${o.grand_total ?? ''},${o.items.length}`
        ),
      ]
    } else if (type === 'expenses') {
      const expenses = await db.expense.findMany({ where, orderBy: { created_at: 'desc' } })
      csvRows = [
        'id,created_at,category,amount,description',
        ...expenses.map(e =>
          `${e.id},${e.created_at.toISOString()},${e.category ?? ''},${e.amount ?? ''},${(e.description ?? '').replace(/,/g, ';')}`
        ),
      ]
    } else {
      csvRows = ['error', 'Unknown export type']
    }

    return jsonSuccess({
      format: 'csv',
      filename,
      content_type: 'text/csv',
      content: csvRows.join('\n'),
    })
  } catch (e) {
    return handleError(e)
  }
}
