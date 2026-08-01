import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const customer = await db.customer.findFirst({ where: { user_id: user.id } })
    if (!customer) return jsonSuccess({ current_streak: 0, longest_streak: 0, total_scans: 0 })

    const streak = await db.customerStreak.findUnique({ where: { customer_user_id: user.id } })

    return jsonSuccess({
      current_streak: streak?.current_streak ?? 0,
      longest_streak: streak?.longest_streak ?? 0,
      total_scans: streak?.total_check_ins ?? 0,
    })
  } catch (e) {
    return handleError(e)
  }
}
