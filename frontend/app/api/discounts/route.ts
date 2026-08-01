import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, requirePlanFeature, jsonError, jsonSuccess, handleError, resolveBranchId } from '@/lib/api-utils'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const CreateDiscountSchema = z.object({
  code: z.string().max(20),
  type: z.enum(['percentage', 'flat']),
  value: z.number().positive(),
  min_order: z.number().min(0).optional(),
  max_uses: z.number().int().optional(),
  valid_from: z.string(),
  valid_to: z.string(),
  customer_user_id: z.string().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)

    const cafe = await db.cafe.findUnique({ where: { id: cafeId! }, select: { brand_id: true } })
    const brandCafes = cafe ? await db.cafe.findMany({ where: { brand_id: cafe.brand_id }, select: { id: true } }) : []
    const cafeIds = brandCafes.length > 0 ? brandCafes.map(c => c.id) : [cafeId!]

    const discounts = await db.discount.findMany({
      where: { cafe_id: { in: cafeIds } },
      orderBy: { valid_to: 'desc' },
    })
    return jsonSuccess(discounts)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePlanFeature(req, 'coupons')
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'No cafe assigned.', 403)

    const body = await req.json()
    const parsed = CreateDiscountSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const code = parsed.data.code.toUpperCase()
    const existing = await db.discount.findFirst({ where: { cafe_id: cafeId, code } })
    if (existing) return jsonError('CONFLICT', 'Discount code already exists.', 409)

    const discount = await db.discount.create({
      data: {
        cafe_id: cafeId,
        code,
        type: parsed.data.type,
        value: parsed.data.value,
        min_order: parsed.data.min_order ?? 0,
        max_uses: parsed.data.max_uses,
        valid_from: new Date(parsed.data.valid_from),
        valid_to: new Date(parsed.data.valid_to),
        customer_user_id: parsed.data.customer_user_id,
      },
    })

    await writeAuditLog({
      request: req, action: 'discount.create', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'discount', resource_id: discount.id,
      new_value: { code, type: parsed.data.type, value: parsed.data.value },
    })

    return jsonSuccess(discount, 201)
  } catch (e) {
    return handleError(e)
  }
}
