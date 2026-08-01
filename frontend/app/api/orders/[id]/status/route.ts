import { NextRequest } from 'next/server'
import { requireUser, resolveBranchId, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { isValidStatusTransition, withBillNumber } from '@/lib/order-utils'
import { reverseLoyaltyPoints } from '@/lib/loyalty-service'
import { emitToStaff, emitToTable, emitToCustomer } from '@/lib/socket-emit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'
import { OrderStatus } from '@prisma/client'

const Schema = z.object({ status: z.nativeEnum(OrderStatus) })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireUser(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'Access denied.', 403)

    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const order = await db.order.findUnique({ where: { id } })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)
    if (order.cafe_id !== cafeId) return jsonError('FORBIDDEN', 'Access denied.', 403)

    const newStatus = parsed.data.status
    if (!isValidStatusTransition(order.status, newStatus)) {
      return jsonError('INVALID_TRANSITION', `Cannot change from ${order.status} to ${newStatus}.`, 400)
    }

    const updateData: Record<string, unknown> = { status: newStatus }

    const needsBillNumber = newStatus === 'billed' && !order.bill_number
    if (needsBillNumber) {
      updateData.billed_at = new Date()
    }

    if (newStatus === 'cancelled') {
      await reverseLoyaltyPoints(order.id)
      if (order.table_id) {
        const otherActive = await db.order.count({
          where: { table_id: order.table_id, id: { not: id }, status: { notIn: ['completed', 'cancelled'] } },
        })
        if (otherActive === 0) {
          await db.table.update({ where: { id: order.table_id }, data: { status: 'available' } })
        }
      }
    }

    if (newStatus === 'completed' && order.table_id) {
      const otherActive = await db.order.count({
        where: { table_id: order.table_id, id: { not: id }, status: { notIn: ['completed', 'cancelled'] } },
      })
      if (otherActive === 0) {
        await db.table.update({ where: { id: order.table_id }, data: { status: 'available' } })
      }
    }

    const includeShape = {
      items: { include: { menu_item: { select: { id: true, name_en: true, name_ne: true, image_url: true } } } },
      table: { select: { id: true, name: true } },
      waiter: { select: { id: true, name: true } },
    }

    // Claim the bill number in the same write that flips the status, retrying on
    // a unique-index collision if another station billed at the same instant.
    const updated = needsBillNumber
      ? await withBillNumber(order.cafe_id, (billNumber) =>
          db.order.update({
            where: { id },
            data: { ...updateData, bill_number: billNumber },
            include: includeShape,
          }),
        )
      : await db.order.update({ where: { id }, data: updateData, include: includeShape })

    emitToStaff(order.cafe_id, 'order:status', { id: updated.id, status: updated.status, bill_number: updated.bill_number })
    if (order.table_id) emitToTable(order.table_id, 'order:status', { id: updated.id, status: updated.status })
    if (order.customer_user_id) emitToCustomer(order.customer_user_id, 'order:status', { id: updated.id, status: updated.status })

    await writeAuditLog({
      request: req, action: 'order.status_change', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'order', resource_id: id,
      old_value: { status: order.status },
      new_value: { status: newStatus },
    })

    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
