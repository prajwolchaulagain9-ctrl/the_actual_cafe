import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin(req)

    const dateFrom = req.nextUrl.searchParams.get('date_from')
    const dateTo = req.nextUrl.searchParams.get('date_to')

    const dateFilter: { created_at?: { gte?: Date; lte?: Date } } = {}
    if (dateFrom || dateTo) {
      dateFilter.created_at = {}
      if (dateFrom) dateFilter.created_at.gte = new Date(dateFrom)
      if (dateTo) dateFilter.created_at.lte = new Date(dateTo)
    }

    const [orderAgg, paidAgg, customerCount, reviewCount] = await Promise.all([
      db.order.aggregate({
        _sum: { grand_total: true },
        _count: { id: true },
        _avg: { grand_total: true },
        where: dateFilter,
      }),
      db.order.aggregate({
        _sum: { grand_total: true },
        where: { ...dateFilter, payment_status: 'paid' },
      }),
      db.customer.count({ where: dateFilter }),
      db.review.count({ where: dateFilter }),
    ])

    return jsonSuccess({
      total_revenue: Number(orderAgg._sum.grand_total ?? 0),
      total_orders: orderAgg._count.id,
      avg_order_value: Number(orderAgg._avg.grand_total ?? 0),
      paid_revenue: Number(paidAgg._sum.grand_total ?? 0),
      customers: customerCount,
      reviews: reviewCount,
    })
  } catch (e) {
    return handleError(e)
  }
}
