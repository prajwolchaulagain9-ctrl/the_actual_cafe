import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, resolveBranchId, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { emitToStaff } from '@/lib/socket-emit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const UpdateOrderSchema = z.object({
  notes: z.string().max(500).optional(),
  kitchen_notes: z.string().max(500).optional(),
  waiter_id: z.string().optional(),
})

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireUser(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)
    const order = await db.order.findFirst({
      where: { id, cafe_id: cafeId },
      include: {
        items: { include: { menu_item: { select: { id: true, name_en: true, name_ne: true, image_url: true, category_id: true } } } },
        table: { select: { id: true, name: true } },
        waiter: { select: { id: true, name: true } },
        customer_user: { select: { id: true, name: true, phone: true } },
        kots: true,
      },
    })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)
    return jsonSuccess(order)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireUser(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)

    const order = await db.order.findFirst({ where: { id, cafe_id: cafeId } })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)

    const body = await req.json()
    const parsed = UpdateOrderSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const updated = await db.order.update({
      where: { id },
      data: parsed.data,
      include: { items: true, table: true },
    })

    emitToStaff(cafeId, 'order:updated', updated)

    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireUser(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)

    const order = await db.order.findFirst({ where: { id, cafe_id: cafeId } })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)

    if (!['pending', 'cancelled'].includes(order.status)) {
      return jsonError('CANNOT_DELETE', 'Only pending or cancelled orders can be deleted.', 400)
    }

    await db.order.delete({ where: { id } })

    await writeAuditLog({
      request: req, action: 'order.delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'order', resource_id: id,
    })

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
