import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { emitToStaff } from '@/lib/socket-emit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const UpdateTableSchema = z.object({
  status: z.enum(['available', 'occupied', 'reserved', 'cleaning']).optional(),
  assigned_staff_id: z.string().nullable().optional(),
  name: z.string().max(100).optional(),
  capacity: z.number().int().positive().optional(),
  floor: z.string().max(50).optional(),
})

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const table = await db.table.findFirst({
      where: { id, cafe_id: user.cafe_id! },
      include: { assigned_staff: { select: { id: true, name: true } } },
    })
    if (!table) return jsonError('NOT_FOUND', 'Table not found.', 404)
    return jsonSuccess(table)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const body = await req.json()
    const parsed = UpdateTableSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const table = await db.table.findFirst({ where: { id, cafe_id: user.cafe_id! } })
    if (!table) return jsonError('NOT_FOUND', 'Table not found.', 404)

    const updated = await db.table.update({ where: { id }, data: parsed.data })

    emitToStaff(user.cafe_id!, 'table:updated', updated)

    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const table = await db.table.findFirst({ where: { id, cafe_id: user.cafe_id! } })
    if (!table) return jsonError('NOT_FOUND', 'Table not found.', 404)

    const activeOrders = await db.order.count({
      where: { table_id: id, status: { notIn: ['completed', 'cancelled'] } },
    })
    if (activeOrders > 0) {
      return jsonError('TABLE_IN_USE', 'Cannot delete a table with active orders.', 400)
    }

    await db.table.delete({ where: { id } })

    await writeAuditLog({
      request: req, action: 'table.delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'table', resource_id: id,
      old_value: { name: table.name },
    })

    return jsonSuccess({ message: 'Table deleted.' })
  } catch (e) {
    return handleError(e)
  }
}
