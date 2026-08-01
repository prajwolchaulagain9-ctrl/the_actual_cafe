import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const UpdateItemSchema = z.object({
  name_en: z.string().max(100).optional(),
  name_ne: z.string().max(100).optional(),
  description_en: z.string().max(500).optional(),
  description_ne: z.string().max(500).optional(),
  price: z.number().positive().optional(),
  category_id: z.string().optional(),
  image_url: z.string().max(500).nullable().optional(),
  is_available: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  preparation_time_mins: z.number().int().min(1).optional(),
})

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const item = await db.menuItem.findUnique({
      where: { id },
      include: { category: { select: { id: true, name_en: true, name_ne: true } } },
    })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Menu item not found.', 404)
    return jsonSuccess(item)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const item = await db.menuItem.findUnique({ where: { id } })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Menu item not found.', 404)

    const body = await req.json()
    const parsed = UpdateItemSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    if (parsed.data.category_id) {
      const cat = await db.category.findUnique({ where: { id: parsed.data.category_id } })
      if (!cat || cat.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Category not found in this cafe.', 404)
    }

    const updated = await db.menuItem.update({ where: { id }, data: parsed.data })

    await writeAuditLog({
      request: req, action: 'menu.item_update', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'menu_item', resource_id: id,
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
    const item = await db.menuItem.findUnique({ where: { id } })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Menu item not found.', 404)

    const activeOrderItem = await db.orderItem.findFirst({
      where: { menu_item_id: id, order: { status: { in: ['pending', 'confirmed', 'preparing', 'ready', 'served'] } } },
    })
    if (activeOrderItem) return jsonError('CONFLICT', 'Cannot delete item with active orders.', 409)

    await db.menuItem.delete({ where: { id } })

    await writeAuditLog({
      request: req, action: 'menu.item_delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'menu_item', resource_id: id,
      old_value: { name: item.name_en },
    })

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
