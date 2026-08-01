import { NextRequest } from 'next/server'
import { requireUser, resolveBranchId, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { emitToStaff } from '@/lib/socket-emit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'
import { OrderItemStatus } from '@prisma/client'

const Schema = z.object({ status: z.nativeEnum(OrderItemStatus) })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  try {
    const { id, itemId } = await params
    const user = await requireUser(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const order = await db.order.findUnique({ where: { id } })
    if (!order || order.cafe_id !== cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)

    const item = await db.orderItem.findUnique({ where: { id: itemId } })
    if (!item || item.order_id !== id) return jsonError('NOT_FOUND', 'Item not found.', 404)

    const updated = await db.orderItem.update({
      where: { id: itemId },
      data: { status: parsed.data.status },
    })

    emitToStaff(order.cafe_id, 'order:item_status', {
      order_id: id, item_id: itemId, status: parsed.data.status,
    })

    if (order.table_id) {
      const { emitToTable } = await import('@/lib/socket-emit')
      emitToTable(order.table_id, 'order:item_status', {
        order_id: id, item_id: itemId, status: parsed.data.status,
      })
    }

    await writeAuditLog({
      request: req, action: 'order.item_status_change', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'order_item', resource_id: itemId,
      old_value: { status: item.status },
      new_value: { status: parsed.data.status },
    })

    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
