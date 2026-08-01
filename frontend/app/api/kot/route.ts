import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { emitToStaff } from '@/lib/socket-emit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)

    const kots = await db.kot.findMany({
      where: { cafe_id: user.cafe_id!, status: { in: ['pending', 'in_progress'] } },
      include: {
        order: {
          select: {
            id: true,
            bill_number: true,
            table_id: true,
            table: { select: { name: true } },
            items: {
              select: {
                id: true,
                quantity: true,
                status: true,
                special_instructions: true,
                menu_item: { select: { name_en: true, name_ne: true } },
              },
            },
          },
        },
      },
      orderBy: { printed_at: 'asc' },
    })

    return jsonSuccess({ kots })
  } catch (e) {
    return handleError(e)
  }
}

const UpdateKotSchema = z.object({
  kot_id: z.string(),
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  acknowledged: z.boolean().optional(),
})

const UpdateItemSchema = z.object({
  item_id: z.string(),
  status: z.enum(['pending', 'preparing', 'ready', 'served']),
})

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireStaff(req)

    const body = await req.json()

    if (body.item_id) {
      const parsed = UpdateItemSchema.safeParse(body)
      if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)
      const item = await db.orderItem.update({
        where: { id: parsed.data.item_id },
        data: { status: parsed.data.status },
      })

      emitToStaff(user.cafe_id!, 'kot:item_status', { item_id: parsed.data.item_id, status: parsed.data.status })

      await writeAuditLog({
        request: req, action: 'kot.item_status', status: 'success',
        actor_id: user.id, actor_role: user.role,
        resource_type: 'order_item', resource_id: parsed.data.item_id,
        new_value: { status: parsed.data.status },
      })

      return jsonSuccess({ item })
    }

    const parsed = UpdateKotSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const data: Record<string, unknown> = {}
    if (parsed.data.status) data.status = parsed.data.status
    if (parsed.data.status === 'completed') data.completed_at = new Date()
    if (parsed.data.acknowledged) data.acknowledged_at = new Date()

    const kot = await db.kot.update({
      where: { id: parsed.data.kot_id },
      data,
    })

    emitToStaff(user.cafe_id!, 'kot:updated', { kot_id: parsed.data.kot_id, status: kot.status })

    return jsonSuccess({ kot })
  } catch (e) {
    return handleError(e)
  }
}
