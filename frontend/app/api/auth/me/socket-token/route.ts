import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { signAccessToken } from '@/lib/auth'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    // cafe_id is required: the socket server derives room membership from the
    // token alone, so omitting it would leave staff unable to join their cafe.
    const socketToken = await signAccessToken({ sub: user.id, role: user.role, cafe_id: user.cafe_id })
    return jsonSuccess({ token: socketToken })
  } catch (e) {
    return handleError(e)
  }
}
