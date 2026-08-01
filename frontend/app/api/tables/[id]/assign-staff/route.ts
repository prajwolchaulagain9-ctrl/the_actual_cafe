import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { emitToStaff } from '@/lib/socket-emit'
import { z } from 'zod'

const Schema = z.object({ staff_id: z.string().nullable() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireCafeManager(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const table = await db.table.findUnique({ where: { id } })
    if (!table || table.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Table not found.', 404)

    if (parsed.data.staff_id) {
      const staff = await db.user.findUnique({ where: { id: parsed.data.staff_id } })
      if (!staff || staff.cafe_id !== user.cafe_id || staff.role === 'customer') {
        return jsonError('NOT_FOUND', 'Staff member not found.', 404)
      }
    }

    const updated = await db.table.update({ where: { id }, data: { assigned_staff_id: parsed.data.staff_id } })
    emitToStaff(user.cafe_id!, 'table:staff_assigned', { table_id: id, staff_id: parsed.data.staff_id })
    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
