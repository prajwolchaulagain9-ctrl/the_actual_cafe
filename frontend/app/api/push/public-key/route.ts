import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'

export async function GET(req: NextRequest) {
  try {
    await requireUser(req)
    const key = process.env.VAPID_PUBLIC_KEY
    if (!key) return jsonError('PUSH_NOT_CONFIGURED', 'Push notifications are not configured on this server.', 503)
    return jsonSuccess({ key })
  } catch (e) {
    return handleError(e)
  }
}
