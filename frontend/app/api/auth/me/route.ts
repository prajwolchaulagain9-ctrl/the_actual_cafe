import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    return jsonSuccess({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        cafe_id: user.cafe_id,
        staff_id: user.staff_id,
        can_view_analytics: user.can_view_analytics,
        last_login_at: user.last_login_at,
      },
    })
  } catch (e) {
    return handleError(e)
  }
}
