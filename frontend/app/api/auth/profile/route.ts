import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { z } from 'zod'

const UpdateSchema = z.object({
  name: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user) return jsonError('UNAUTHORIZED', 'Authentication required.', 401)

    const profile = await db.user.findUnique({
      where: { id: user.id },
      select: {
        id: true, name: true, email: true, phone: true, role: true,
        cafe_id: true, staff_id: true,
        created_at: true, last_login_at: true,
      },
    })
    return jsonSuccess({ user: profile })
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user) return jsonError('UNAUTHORIZED', 'Authentication required.', 401)

    const body = await req.json()
    const parsed = UpdateSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const updated = await db.user.update({
      where: { id: user.id },
      data: parsed.data,
      select: { id: true, name: true, email: true, phone: true },
    })

    return jsonSuccess({ user: updated })
  } catch (e) {
    return handleError(e)
  }
}
