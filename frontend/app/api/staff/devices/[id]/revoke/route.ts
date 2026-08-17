import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCafeManager(req); const { id } = await params
    const session = await db.deviceSession.findFirst({ where: { id, user: { cafe_id: user.cafe_id } } })
    if (!session) return jsonError('NOT_FOUND', 'Device not found.', 404)
    await db.$transaction([
      db.deviceSession.update({ where: { id }, data: { revoked_at: new Date() } }),
      db.fcmToken.deleteMany({ where: { user_id: session.user_id, device_id: session.device_id } }),
    ])
    return jsonSuccess({ success: true })
  } catch (e) { return handleError(e) }
}
