import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const { searchParams } = new URL(req.url)
    const tableId = searchParams.get('table_id')

    let cafe = null
    if (tableId) {
      const table = await db.table.findUnique({
        where: { id: tableId },
        select: { cafe_id: true },
      })
      if (table) {
        const [cafeRecord, settings] = await Promise.all([
          db.cafe.findUnique({
            where: { id: table.cafe_id },
            select: { id: true, name: true, plan_tier: true },
          }),
          db.cafeSettings.findUnique({
            where: { cafe_id: table.cafe_id },
            select: {
              description: true, address: true, phone: true,
              image_url: true, logo_url: true, customer_theme: true,
            },
          }),
        ])
        if (cafeRecord) {
          cafe = {
            id: cafeRecord.id,
            name: cafeRecord.name,
            plan_tier: cafeRecord.plan_tier,
            ...settings,
          }
        }
      }
    }

    const customer = await db.customer.findFirst({ where: { user_id: user.id } })
    const pointsBalance = customer?.loyalty_points ?? 0

    const activeOrder = await db.order.findFirst({
      where: { customer_user_id: user.id, status: { in: ['pending', 'preparing', 'ready'] } },
      orderBy: { created_at: 'desc' },
      select: { id: true },
    })

    return jsonSuccess({
      customer_name: user.name,
      points_balance: pointsBalance,
      cafe,
      plan_tier: cafe?.plan_tier ?? null,
      active_order_id: activeOrder?.id ?? null,
    })
  } catch (e) {
    return handleError(e)
  }
}
