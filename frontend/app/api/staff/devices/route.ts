import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCafeManager(req)
    const sessions = await db.deviceSession.findMany({ where: { user: { cafe_id: user.cafe_id } }, include: { user: { select: { id: true, name: true, staff_id: true, role: true } } }, orderBy: { last_seen_at: 'desc' } })
    return jsonSuccess({ devices: sessions })
  } catch (e) { return handleError(e) }
}
