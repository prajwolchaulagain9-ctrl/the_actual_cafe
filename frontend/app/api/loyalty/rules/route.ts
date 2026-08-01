import { NextRequest } from 'next/server'
import { requireStaff, resolveBranchId, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'No cafe associated.', 404)

    let rule = await db.loyaltyRule.findFirst({ where: { cafe_id: cafeId } })
    if (!rule) {
      // Also try global rule (cafe_id is null)
      rule = await db.loyaltyRule.findFirst({ where: { cafe_id: null } })
    }
    if (!rule) {
      // Return a sensible default
      return jsonSuccess({
        id: '',
        name: 'Default loyalty',
        earn_rate: 0.01,
        redeem_rate: 1,
        minimum_points: 100,
        max_discount_amount: 500,
        max_discount_percent: 20,
        points_expire_days: null,
        is_active: false,
        created_by: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
    }

    return jsonSuccess(rule)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'No cafe associated.', 404)

    const body = await req.json()

    let rule = await db.loyaltyRule.findFirst({ where: { cafe_id: cafeId } })

    if (rule) {
      rule = await db.loyaltyRule.update({
        where: { id: rule.id },
        data: {
          name: body.name ?? rule.name,
          earn_rate: body.earn_rate ?? rule.earn_rate,
          redeem_rate: body.redeem_rate ?? rule.redeem_rate,
          minimum_points: body.minimum_points ?? rule.minimum_points,
          is_active: body.is_active ?? rule.is_active,
        },
      })
    } else {
      rule = await db.loyaltyRule.create({
        data: {
          cafe_id: cafeId,
          name: body.name ?? 'Loyalty rule',
          earn_rate: body.earn_rate ?? 0.01,
          redeem_rate: body.redeem_rate ?? 1,
          minimum_points: body.minimum_points ?? 100,
          is_active: body.is_active ?? true,
          created_by: user.id,
        },
      })
    }

    return jsonSuccess(rule)
  } catch (e) {
    return handleError(e)
  }
}
