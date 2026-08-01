import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { z } from 'zod'

const CreateMenuItemSchema = z.object({
  category_id: z.string(),
  name_en: z.string().max(100),
  name_ne: z.string().max(100),
  description_en: z.string().optional(),
  description_ne: z.string().optional(),
  price: z.number().positive(),
  is_available: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  preparation_time_mins: z.number().int().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cafe_id = searchParams.get('cafe_id')
    const category_id = searchParams.get('category_id')

    const where: Record<string, unknown> = {}
    if (cafe_id) where.cafe_id = cafe_id
    if (category_id) where.category_id = category_id

    const items = await db.menuItem.findMany({
      where,
      include: { category: true },
      orderBy: { created_at: 'asc' },
    })
    return jsonSuccess(items)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('FORBIDDEN', 'No cafe assigned.', 403)

    const body = await req.json()
    const parsed = CreateMenuItemSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const item = await db.menuItem.create({
      data: { ...parsed.data, cafe_id: user.cafe_id, created_by: user.id },
    })
    return jsonSuccess(item, 201)
  } catch (e) {
    return handleError(e)
  }
}
