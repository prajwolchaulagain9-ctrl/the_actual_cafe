import { NextRequest } from 'next/server'
import { requireStaff, resolveBranchId, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const CreateSchema = z.object({
  name_en: z.string().max(100),
  name_ne: z.string().max(100).optional(),
  sort_order: z.number().int().optional(),
  is_active: z.boolean().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess([])

    const categories = await db.category.findMany({
      where: { cafe_id: cafeId },
      orderBy: { sort_order: 'asc' },
    })
    return jsonSuccess(categories)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'No cafe assigned.', 403)

    const body = await req.json()
    const parsed = CreateSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const category = await db.category.create({
      data: {
        cafe_id: cafeId,
        name_en: parsed.data.name_en,
        name_ne: parsed.data.name_ne ?? parsed.data.name_en,
        sort_order: parsed.data.sort_order ?? 0,
        is_active: parsed.data.is_active ?? true,
      },
    })

    await writeAuditLog({
      request: req, action: 'menu.category_create', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'category', resource_id: category.id,
      new_value: { name: category.name_en },
    })

    return jsonSuccess(category, 201)
  } catch (e) {
    return handleError(e)
  }
}
