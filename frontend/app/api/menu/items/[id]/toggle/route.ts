import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const item = await db.menuItem.findUnique({ where: { id } })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Menu item not found.', 404)

    const updated = await db.menuItem.update({ where: { id }, data: { is_available: !item.is_available } })
    return jsonSuccess({ is_available: updated.is_available })
  } catch (e) {
    return handleError(e)
  }
}
