import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { isStaff } from '@/lib/order-utils'
import { dispatchDueWaiterCalls } from '@/lib/notification-repeat'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (user.cafe_id && isStaff(user.role)) await dispatchDueWaiterCalls(user.cafe_id)
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const limit = Math.min(200, parseInt(searchParams.get('limit') ?? '100'))
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

    const conditions: Record<string, unknown>[] = []

    const NOTIF_ROLE_MAP: Record<string, string> = {
      cafe_owner: 'staff',
      branch_admin: 'staff',
      admin: 'staff',
      staff: 'staff',
      waiter: 'waiter',
      kitchen_staff: 'kitchen_staff',
      customer: 'customer',
    }

    if (isStaff(user.role)) {
      conditions.push({ recipient_user_id: user.id })
      const notifRole = NOTIF_ROLE_MAP[user.role]
      if (notifRole) conditions.push({ recipient_role: notifRole })
      conditions.push({
        recipient_user_id: null,
        recipient_role: null,
        order: { cafe_id: user.cafe_id },
      })
    } else {
      conditions.push({ recipient_user_id: user.id })
      conditions.push({ recipient_role: 'customer' })
    }

    const where: Record<string, unknown> = { OR: conditions, created_at: { gte: since } }
    if (status) where.status = status

    const notifications = await db.notification.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limit,
      include: { order: { select: { id: true, bill_number: true, table_id: true } }, acknowledged_by_user: { select: { id: true, name: true } } },
    })
    return jsonSuccess(notifications)
  } catch (e) {
    return handleError(e)
  }
}
