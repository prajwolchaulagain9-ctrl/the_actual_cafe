import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { emitToStaff } from '@/lib/socket-emit'
import { z } from 'zod'

const Schema = z.object({ reason: z.string().trim().min(3).max(300) })
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireStaff(req); const { id } = await params; const parsed = Schema.safeParse(await req.json())
    if (!parsed.success) return jsonError('VALIDATION_ERROR', 'A cancellation reason is required.', 422)
    const order = await db.order.findFirst({ where: { id, cafe_id: user.cafe_id! }, include: { kots: true } })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)
    if (order.status !== 'pending' || order.kots.some(k => k.acknowledged_at || k.status !== 'pending')) return jsonError('KITCHEN_ACCEPTED', 'The kitchen has already accepted this order.', 409)
    const updated = await db.order.update({ where: { id }, data: { status: 'cancelled', notes: [order.notes, `Cancelled: ${parsed.data.reason}`].filter(Boolean).join('\n') }, include: { table: true } })
    await db.kot.updateMany({ where: { order_id: id }, data: { status: 'cancelled' } }); emitToStaff(user.cafe_id!, 'order:cancelled', updated); return jsonSuccess(updated)
  } catch (e) { return handleError(e) }
}
