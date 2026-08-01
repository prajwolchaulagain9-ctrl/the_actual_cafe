import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireUser(req)
    await db.notification.updateMany({
      where: { id, recipient_user_id: user.id },
      data: { status: 'delivered', delivered_at: new Date() },
    })
    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
