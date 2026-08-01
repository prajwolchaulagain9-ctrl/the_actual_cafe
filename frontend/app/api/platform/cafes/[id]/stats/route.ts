import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    await requirePlatformAdmin(req)
    const [orders, revenue, menuItems, categories, tables, customers] = await Promise.all([
      db.order.count({ where: { cafe_id: id } }),
      db.order.aggregate({ _sum: { grand_total: true }, where: { cafe_id: id, payment_status: 'paid' } }),
      db.menuItem.count({ where: { cafe_id: id } }),
      db.category.count({ where: { cafe_id: id } }),
      db.table.count({ where: { cafe_id: id } }),
      db.customer.count({ where: { cafe_id: id } }),
    ])
    return jsonSuccess({
      total_orders: orders, total_revenue: Number(revenue._sum.grand_total ?? 0),
      menu_items_count: menuItems, categories_count: categories,
      tables_count: tables, customers_count: customers,
    })
  } catch (e) {
    return handleError(e)
  }
}
