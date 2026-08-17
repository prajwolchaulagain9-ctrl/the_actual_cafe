import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { emitToStaff } from '@/lib/socket-emit'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireStaff(req); const { id } = await params
    const result = await db.order.updateMany({ where: { id, cafe_id: user.cafe_id!, waiter_id: null, status: { notIn: ['cancelled','completed'] } }, data: { waiter_id: user.id } })
    if (result.count === 0) return jsonError('ALREADY_CLAIMED', 'This work has already been claimed.', 409)
    const order = await db.order.findUnique({ where: { id }, include: { table: true, waiter: { select: { id: true, name: true } } } })
    emitToStaff(user.cafe_id!, 'order:claimed', order); return jsonSuccess(order)
  } catch (e) { return handleError(e) }
}
