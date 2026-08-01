import { NextRequest } from 'next/server'
import { requireUser, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const body = await req.json()
    const parsed = z.object({ name: z.string().max(100).optional(), phone: z.string().max(10).optional() }).safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)
    const updated = await db.user.update({ where: { id: user.id }, data: parsed.data })
    return jsonSuccess({ user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role, phone: updated.phone, cafe_id: updated.cafe_id } })
  } catch (e) {
    return handleError(e)
  }
}
