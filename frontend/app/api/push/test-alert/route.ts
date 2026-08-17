import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, handleError } from '@/lib/api-utils'
import { sendPushToUsers } from '@/lib/push'

export async function POST(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    await sendPushToUsers([user.id], { title: 'SwadLink test alert', body: 'Notifications are working on this device.', url: '/alerts', tag: `test:${Date.now()}`, channel: 'general', eventType: 'test_alert' })
    return jsonSuccess({ success: true })
  } catch (e) { return handleError(e) }
}
