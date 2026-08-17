import { NextRequest } from 'next/server'
import { dispatchDueWaiterCalls } from '@/lib/notification-repeat'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'

export async function POST(req: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET
    if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return jsonError('FORBIDDEN', 'Invalid cron secret.', 403)
    await dispatchDueWaiterCalls(); return jsonSuccess({ success: true })
  } catch (e) { return handleError(e) }
}
