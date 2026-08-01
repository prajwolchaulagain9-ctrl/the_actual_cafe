import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const url = new URL(req.url)
    const page = parseInt(url.searchParams.get('page') ?? '1', 10)
    const limit = parseInt(url.searchParams.get('limit') ?? '20', 10)
    const skip = (page - 1) * limit

    const where = { customer_user_id: user.id }
    const [orders, total] = await Promise.all([
      db.order.findMany({ where, orderBy: { created_at: 'desc' }, skip, take: limit, include: { items: true } }),
      db.order.count({ where }),
    ])

    return jsonSuccess({ orders, total, page, limit })
  } catch (e) {
    return handleError(e)
  }
}
