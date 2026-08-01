import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)
    await db.notification.updateMany({
      where: { recipient_user_id: user.id, read_at: null },
      data: { read_at: new Date() },
    })
    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
