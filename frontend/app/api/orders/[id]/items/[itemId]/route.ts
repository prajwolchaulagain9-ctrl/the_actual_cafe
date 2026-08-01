import { NextRequest } from 'next/server'
import { requireUser, resolveBranchId, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { roundMoney } from '@/lib/order-utils'
import { emitToStaff } from '@/lib/socket-emit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const PatchSchema = z.object({
  quantity: z.number().int().min(1).max(99).optional(),
  special_instructions: z.string().max(200).optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  try {
    const { id, itemId } = await params
    const user = await requireUser(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)
    const body = await req.json()
    const parsed = PatchSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const order = await db.order.findUnique({ where: { id } })
    if (!order || order.cafe_id !== cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)

    if (['completed', 'cancelled', 'billed'].includes(order.status)) {
      return jsonError('ORDER_CLOSED', 'Cannot modify items on a closed order.', 400)
    }

    const item = await db.orderItem.findUnique({ where: { id: itemId } })
    if (!item || item.order_id !== id) return jsonError('NOT_FOUND', 'Item not found.', 404)

    const updateData: Record<string, unknown> = {}
    if (parsed.data.special_instructions !== undefined) updateData.special_instructions = parsed.data.special_instructions
    if (parsed.data.quantity !== undefined) {
      updateData.quantity = parsed.data.quantity
      updateData.subtotal = roundMoney(Number(item.unit_price) * parsed.data.quantity)
    }

    await db.orderItem.update({ where: { id: itemId }, data: updateData })

    if (parsed.data.quantity !== undefined) {
      await recalcOrderTotals(id, order.cafe_id)
    }

    const fullOrder = await db.order.findUnique({
      where: { id },
      include: {
        items: { include: { menu_item: { select: { id: true, name_en: true, name_ne: true, image_url: true } } } },
        table: { select: { id: true, name: true } },
      },
    })

    emitToStaff(order.cafe_id, 'order:item_updated', { order_id: id })
    return jsonSuccess(fullOrder)
  } catch (e) {
    return handleError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  try {
    const { id, itemId } = await params
    const user = await requireUser(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)
    const order = await db.order.findUnique({ where: { id } })
    if (!order || order.cafe_id !== cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)

    if (['completed', 'cancelled', 'billed'].includes(order.status)) {
      return jsonError('ORDER_CLOSED', 'Cannot modify items on a closed order.', 400)
    }

    await db.orderItem.delete({ where: { id: itemId } })
    await recalcOrderTotals(id, order.cafe_id)

    const fullOrder = await db.order.findUnique({
      where: { id },
      include: {
        items: { include: { menu_item: { select: { id: true, name_en: true, name_ne: true, image_url: true } } } },
        table: { select: { id: true, name: true } },
      },
    })

    emitToStaff(order.cafe_id, 'order:item_removed', { order_id: id, item_id: itemId })

    await writeAuditLog({
      request: req, action: 'order.item_delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'order_item', resource_id: itemId,
      old_value: { order_id: id },
    })

    return jsonSuccess(fullOrder)
  } catch (e) {
    return handleError(e)
  }
}

async function recalcOrderTotals(orderId: string, cafeId: string) {
  const items = await db.orderItem.findMany({ where: { order_id: orderId } })
  const subtotal = roundMoney(items.reduce((sum, i) => sum + Number(i.subtotal), 0))
  const order = await db.order.findUnique({ where: { id: orderId } })
  const discountAmount = order ? Math.min(Number(order.discount_amount), subtotal) : 0
  const afterDiscount = roundMoney(subtotal - discountAmount)
  const settings = await db.cafeSettings.findUnique({ where: { cafe_id: cafeId } })
  const vatPercent = settings ? Number(settings.vat_percentage) : 13
  const vatAmount = roundMoney(afterDiscount * vatPercent / (100 + vatPercent))

  await db.order.update({
    where: { id: orderId },
    data: { subtotal, discount_amount: discountAmount, vat_amount: vatAmount, grand_total: afterDiscount },
  })
}
