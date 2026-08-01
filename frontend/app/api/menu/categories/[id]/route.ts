import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const UpdateCategorySchema = z.object({
  name_en: z.string().max(100).optional(),
  name_ne: z.string().max(100).optional(),
  description_en: z.string().max(500).optional(),
  description_ne: z.string().max(500).optional(),
  sort_order: z.number().int().optional(),
  is_active: z.boolean().optional(),
})

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const category = await db.category.findUnique({ where: { id } })
    if (!category || category.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Category not found.', 404)
    return jsonSuccess(category)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const category = await db.category.findUnique({ where: { id } })
    if (!category || category.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Category not found.', 404)

    const body = await req.json()
    const parsed = UpdateCategorySchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const updated = await db.category.update({ where: { id }, data: parsed.data })

    await writeAuditLog({
      request: req, action: 'menu.category_update', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'category', resource_id: id,
      new_value: parsed.data,
    })

    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const category = await db.category.findUnique({ where: { id } })
    if (!category || category.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Category not found.', 404)

    const itemCount = await db.menuItem.count({ where: { category_id: id } })
    if (itemCount > 0) return jsonError('CONFLICT', 'Cannot delete category with menu items. Remove items first.', 409)

    await db.category.delete({ where: { id } })

    await writeAuditLog({
      request: req, action: 'menu.category_delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'category', resource_id: id,
      old_value: { name: category.name_en },
    })

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
