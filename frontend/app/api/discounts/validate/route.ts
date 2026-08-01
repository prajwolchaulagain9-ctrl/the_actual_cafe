import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const Schema = z.object({ code: z.string(), cafe_id: z.string(), order_amount: z.number().optional() })

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const cafe = await db.cafe.findUnique({ where: { id: parsed.data.cafe_id }, select: { brand_id: true } })
    const brandCafes = cafe ? await db.cafe.findMany({ where: { brand_id: cafe.brand_id }, select: { id: true } }) : []
    const cafeIds = brandCafes.length > 0 ? brandCafes.map(c => c.id) : [parsed.data.cafe_id]

    const discount = await db.discount.findFirst({
      where: { code: parsed.data.code.toUpperCase(), cafe_id: { in: cafeIds }, is_active: true },
    })
    if (!discount) return jsonError('NOT_FOUND', 'Invalid discount code.', 404)

    const now = new Date()
    if (discount.valid_from > now) return jsonError('INVALID', 'Discount not yet valid.', 400)
    if (discount.valid_to < now) return jsonError('INVALID', 'Discount has expired.', 400)
    if (discount.max_uses && discount.uses_count >= discount.max_uses) return jsonError('INVALID', 'Discount usage limit reached.', 400)

    const minOrder = Number(discount.min_order) || 0
    if (parsed.data.order_amount && parsed.data.order_amount < minOrder) {
      return jsonError('INVALID', `Minimum order amount is ${minOrder}.`, 400)
    }

    let discount_amount = 0
    const orderAmount = parsed.data.order_amount ?? 0
    if (discount.type === 'percentage') {
      discount_amount = Math.round((orderAmount * Number(discount.value)) / 100 * 100) / 100
    } else {
      discount_amount = Math.min(Number(discount.value), orderAmount)
    }

    return jsonSuccess({ valid: true, discount_amount, discount })
  } catch (e) {
    return handleError(e)
  }
}
