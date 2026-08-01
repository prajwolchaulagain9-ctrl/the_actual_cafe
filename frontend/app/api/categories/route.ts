import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { z } from 'zod'

const CreateCategorySchema = z.object({
  name_en: z.string().max(100),
  name_ne: z.string().max(100),
  sort_order: z.number().int().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cafe_id = searchParams.get('cafe_id')
    const where: Record<string, unknown> = { is_active: true }
    if (cafe_id) where.cafe_id = cafe_id

    const categories = await db.category.findMany({
      where,
      include: { menu_items: { where: { is_available: true } } },
      orderBy: { sort_order: 'asc' },
    })
    return jsonSuccess(categories)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('FORBIDDEN', 'No cafe assigned.', 403)

    const body = await req.json()
    const parsed = CreateCategorySchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const category = await db.category.create({
      data: { ...parsed.data, cafe_id: user.cafe_id },
    })
    return jsonSuccess(category, 201)
  } catch (e) {
    return handleError(e)
  }
}
