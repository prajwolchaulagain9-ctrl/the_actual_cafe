import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { z } from 'zod'

const RedeemSchema = z.object({
  cafe_id: z.string(),
  points: z.number().int().positive(),
})

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const action = searchParams.get('action')
    const cafe_id = searchParams.get('cafe_id')

    if (action === 'rules') {
      const where = cafe_id ? { cafe_id, is_active: true } : { is_active: true }
      const rules = await db.loyaltyRule.findMany({ where })
      return jsonSuccess({ rules })
    }

    if (action === 'balance') {
      const user = await requireUser(req)
      const customer = await db.customer.findUnique({ where: { user_id: user.id } })
      return jsonSuccess({ points: customer?.loyalty_points ?? 0 })
    }

    if (action === 'coupons') {
      const user = await requireUser(req)
      const coupons = await db.coupon.findMany({
        where: { customer_id: user.id, is_used: false, expires_at: { gt: new Date() } },
      })
      return jsonSuccess({ coupons })
    }

    if (action === 'preview') {
      const points = parseInt(searchParams.get('points') ?? '0')
      if (!cafe_id) return jsonError('VALIDATION_ERROR', 'cafe_id required.', 422)
      const rule = await db.loyaltyRule.findFirst({ where: { cafe_id } })
      if (!rule) return jsonSuccess({ discount: 0 })
      const discount = points * Number(rule.points_to_currency_ratio)
      return jsonSuccess({ discount })
    }

    return jsonError('VALIDATION_ERROR', 'Invalid action parameter. Use rules, balance, coupons, or preview.', 422)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)

    const body = await req.json()
    const parsed = RedeemSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const { cafe_id, points } = parsed.data

    const customer = await db.customer.findUnique({ where: { user_id: user.id } })
    if (!customer) return jsonError('NOT_FOUND', 'Customer profile not found.', 404)
    if (customer.loyalty_points < points) {
      return jsonError('INSUFFICIENT_POINTS', 'Not enough loyalty points.', 400)
    }

    const rule = await db.loyaltyRule.findFirst({ where: { cafe_id } })
    if (!rule) return jsonError('NOT_FOUND', 'Loyalty rules not configured for this cafe.', 404)

    const discount = points * Number(rule.points_to_currency_ratio)
    const code = `LYL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`

    const [coupon] = await db.$transaction([
      db.coupon.create({
        data: {
          code,
          cafe_id,
          customer_id: user.id,
          discount_amount: discount,
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      }),
      db.customer.update({
        where: { user_id: user.id },
        data: { loyalty_points: { decrement: points } },
      }),
      db.loyaltyLedger.create({
        data: {
          user_id: user.id,
          points: -points,
          type: 'redeem',
          amount_npr: discount,
          description: `Redeemed ${points} points for coupon ${code}`,
        },
      }),
    ])

    return jsonSuccess({ coupon }, 201)
  } catch (e) {
    return handleError(e)
  }
}
