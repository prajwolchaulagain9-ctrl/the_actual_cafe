import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const Schema = z.object({
  qr_token: z.string(),
  customer_id: z.string().optional(),
  customer_phone: z.string().optional(),
  session_id: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const table = await db.table.findFirst({ where: { qr_token: parsed.data.qr_token } })
    if (!table) return jsonError('NOT_FOUND', 'Invalid QR code.', 404)

    let customerUserId = parsed.data.customer_id
    if (!customerUserId && parsed.data.customer_phone) {
      const customer = await db.customer.findFirst({
        where: { phone: parsed.data.customer_phone, cafe_id: table.cafe_id },
      })
      if (customer) customerUserId = customer.user_id ?? undefined
    }

    const scan = await db.qrScanEvent.create({
      data: {
        table_id: table.id,
        customer_user_id: customerUserId,
        qr_token: parsed.data.qr_token,
        session_id: parsed.data.session_id,
      },
    })

    if (customerUserId) {
      const streak = await db.customerStreak.findUnique({ where: { customer_user_id: customerUserId } })
      if (streak) {
        const today = new Date().toISOString().slice(0, 10)
        const lastScan = streak.last_scan_date ? new Date(streak.last_scan_date).toISOString().slice(0, 10) : null
        let newStreak = streak.current_streak
        if (lastScan !== today) {
          const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
          newStreak = lastScan === yesterday ? streak.current_streak + 1 : 1
        }
        await db.customerStreak.update({
          where: { customer_user_id: customerUserId },
          data: {
            current_streak: newStreak,
            longest_streak: Math.max(newStreak, streak.longest_streak),
            total_check_ins: streak.total_check_ins + 1,
            last_scan_date: new Date(),
          },
        })
      } else {
        await db.customerStreak.create({
          data: { customer_user_id: customerUserId, current_streak: 1, longest_streak: 1, total_check_ins: 1, last_scan_date: new Date() },
        })
      }

      const totalCheckIns = (streak?.total_check_ins ?? 0) + 1
      const milestone = await db.streakMilestone.findFirst({ where: { day_number: totalCheckIns, is_active: true } })
      if (milestone) {
        return jsonSuccess({ scan, milestone_reached: milestone }, 201)
      }
    }

    return jsonSuccess({ scan, milestone_reached: null }, 201)
  } catch (e) {
    return handleError(e)
  }
}
