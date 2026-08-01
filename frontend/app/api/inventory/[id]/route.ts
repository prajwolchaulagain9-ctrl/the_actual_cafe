import { NextRequest } from 'next/server'
import { requireStaff, requirePlanFeature, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    await requirePlanFeature(req, 'inventory')
    const item = await db.inventory.findUnique({ where: { id } })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Inventory item not found.', 404)
    return jsonSuccess(item)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    await requirePlanFeature(req, 'inventory')
    const item = await db.inventory.findUnique({ where: { id } })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Inventory item not found.', 404)

    const body = await req.json()
    const data: Record<string, unknown> = {}
    const fields = ['name', 'unit', 'current_stock', 'min_threshold', 'cost_per_unit']
    for (const f of fields) {
      if (body[f] !== undefined) data[f] = body[f]
    }

    const updated = await db.inventory.update({ where: { id }, data })

    await writeAuditLog({
      request: req, action: 'inventory.update', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'inventory', resource_id: id,
      new_value: data,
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
    await requirePlanFeature(req, 'inventory')
    const item = await db.inventory.findUnique({ where: { id } })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Inventory item not found.', 404)
    await db.inventory.delete({ where: { id } })

    await writeAuditLog({
      request: req, action: 'inventory.delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'inventory', resource_id: id,
    })

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
