import { db } from '@/lib/db'

export async function getLoyaltyBalance(userId: string): Promise<number> {
  const result = await db.loyaltyLedger.aggregate({
    where: { user_id: userId },
    _sum: { points: true },
  })
  return result._sum.points ?? 0
}

export async function getActiveLoyaltyRule() {
  return db.loyaltyRule.findFirst({
    where: { is_active: true },
    orderBy: { created_at: 'desc' },
  })
}

export async function ensureLoyaltyRule(createdBy?: string) {
  let rule = await getActiveLoyaltyRule()
  if (!rule) {
    rule = await db.loyaltyRule.create({
      data: {
        name: 'Platform loyalty',
        earn_rate: 0.01,
        redeem_rate: 1.0,
        points_to_currency_ratio: 1.0,
        minimum_points: 100,
        max_discount_amount: 500,
        max_discount_percent: 20,
        created_by: createdBy,
      },
    })
  }
  return rule
}

export async function earnLoyaltyPoints(
  userId: string,
  orderId: string,
  grandTotal: number,
): Promise<number> {
  const rule = await getActiveLoyaltyRule()
  if (!rule) return 0
  const earnRate = Number(rule.earn_rate)
  const points = Math.floor(grandTotal * earnRate)
  if (points <= 0) return 0

  const expiresAt = rule.points_expire_days
    ? new Date(Date.now() + rule.points_expire_days * 24 * 60 * 60 * 1000)
    : null

  await db.loyaltyLedger.create({
    data: {
      user_id: userId,
      order_id: orderId,
      type: 'earn',
      points,
      amount_npr: grandTotal,
      description: `Earned from order`,
      expires_at: expiresAt,
    },
  })
  return points
}

export async function redeemLoyaltyPoints(
  userId: string,
  orderId: string,
  pointsToRedeem: number,
): Promise<{ success: boolean; discountAmount: number; message: string }> {
  const balance = await getLoyaltyBalance(userId)
  if (balance < pointsToRedeem) {
    return { success: false, discountAmount: 0, message: 'Insufficient loyalty points.' }
  }
  const rule = await getActiveLoyaltyRule()
  if (!rule) return { success: false, discountAmount: 0, message: 'Loyalty program not active.' }
  if (pointsToRedeem < rule.minimum_points) {
    return { success: false, discountAmount: 0, message: `Minimum ${rule.minimum_points} points required.` }
  }

  const redeemRate = Number(rule.points_to_currency_ratio)
  const discountAmount = Math.min(
    pointsToRedeem * redeemRate,
    Number(rule.max_discount_amount),
  )

  await db.loyaltyLedger.create({
    data: {
      user_id: userId,
      order_id: orderId,
      type: 'redeem',
      points: -pointsToRedeem,
      amount_npr: discountAmount,
      description: `Redeemed for order`,
    },
  })

  return { success: true, discountAmount, message: `Redeemed ${pointsToRedeem} points for Rs ${discountAmount}.` }
}

export async function reverseLoyaltyPoints(orderId: string) {
  const entries = await db.loyaltyLedger.findMany({ where: { order_id: orderId } })
  for (const entry of entries) {
    await db.loyaltyLedger.create({
      data: {
        user_id: entry.user_id,
        order_id: orderId,
        type: 'adjustment',
        points: -entry.points,
        amount_npr: Number(entry.amount_npr),
        description: `Reversal: order cancelled`,
      },
    })
  }
}

export async function redemptionPreview(
  userId: string,
  orderTotal: number,
  pointsRequested: number,
) {
  const balance = await getLoyaltyBalance(userId)
  const rule = await getActiveLoyaltyRule()
  if (!rule) return { available_points: balance, discount_amount: 0, points_to_use: 0, remaining_total: orderTotal }

  const pointsToUse = Math.min(pointsRequested, balance)
  const redeemRate = Number(rule.points_to_currency_ratio)
  let discountAmount = pointsToUse * redeemRate
  discountAmount = Math.min(discountAmount, Number(rule.max_discount_amount))
  discountAmount = Math.min(discountAmount, orderTotal * Number(rule.max_discount_percent) / 100)
  discountAmount = Math.min(discountAmount, orderTotal)
  discountAmount = Math.round(discountAmount * 100) / 100

  return {
    available_points: balance,
    discount_amount: discountAmount,
    points_to_use: pointsToUse,
    remaining_total: Math.round((orderTotal - discountAmount) * 100) / 100,
  }
}
