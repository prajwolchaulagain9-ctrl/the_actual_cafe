import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params
    await requirePlatformAdmin(req)
    const user = await db.user.findUnique({ where: { id: userId } })
    if (!user) return jsonError('NOT_FOUND', 'User not found.', 404)
    const updated = await db.user.update({ where: { id: userId }, data: { is_active: !user.is_active } })
    return jsonSuccess({ is_active: updated.is_active })
  } catch (e) {
    return handleError(e)
  }
}
