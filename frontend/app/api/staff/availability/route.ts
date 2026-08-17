import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try { const user = await requireStaff(req); return jsonSuccess({ available: user.is_available, updated_at: user.availability_updated_at }) }
  catch (e) { return handleError(e) }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const body = await req.json().catch(() => ({}))
    if (typeof body.available !== 'boolean') return jsonError('VALIDATION_ERROR', 'available must be a boolean.', 422)
    const updated = await db.user.update({ where: { id: user.id }, data: { is_available: body.available, availability_updated_at: new Date() } })
    return jsonSuccess({ available: updated.is_available, updated_at: updated.availability_updated_at })
  } catch (e) { return handleError(e) }
}
