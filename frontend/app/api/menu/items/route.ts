import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError, resolveBranchId } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const CreateItemSchema = z.object({
  category_id: z.string(),
  name_en: z.string().max(100),
  name_ne: z.string().max(100).optional(),
  description_en: z.string().max(500).optional(),
  description_ne: z.string().max(500).optional(),
  price: z.number().positive(),
  image_url: z.string().max(500).optional(),
  is_available: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  preparation_time_mins: z.number().int().min(1).optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess([])

    const url = new URL(req.url)
    const categoryId = url.searchParams.get('category_id')

    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (categoryId) where.category_id = categoryId

    const items = await db.menuItem.findMany({
      where,
      include: { category: { select: { id: true, name_en: true, name_ne: true } } },
      orderBy: { name_en: 'asc' },
    })
    return jsonSuccess(items)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'No cafe.', 403)

    const body = await req.json()
    const parsed = CreateItemSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const category = await db.category.findUnique({ where: { id: parsed.data.category_id } })
    if (!category || category.cafe_id !== cafeId) {
      return jsonError('NOT_FOUND', 'Category not found in this cafe.', 404)
    }

    const item = await db.menuItem.create({
      data: {
        cafe_id: cafeId,
        category_id: parsed.data.category_id,
        name_en: parsed.data.name_en,
        name_ne: parsed.data.name_ne ?? parsed.data.name_en,
        description_en: parsed.data.description_en ?? null,
        description_ne: parsed.data.description_ne ?? null,
        price: parsed.data.price,
        image_url: parsed.data.image_url ?? null,
        is_available: parsed.data.is_available ?? true,
        is_featured: parsed.data.is_featured ?? false,
        preparation_time_mins: parsed.data.preparation_time_mins ?? 10,
        created_by: user.id,
      },
    })

    await writeAuditLog({
      request: req, action: 'menu.item_create', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'menu_item', resource_id: item.id,
      new_value: { name: item.name_en, price: parsed.data.price },
    })

    return jsonSuccess(item, 201)
  } catch (e) {
    return handleError(e)
  }
}
