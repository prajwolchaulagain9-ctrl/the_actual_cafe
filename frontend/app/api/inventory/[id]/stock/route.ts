import { NextRequest } from 'next/server'
import { requireStaff, requirePlanFeature, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({
  quantity_change: z.number(),
  notes: z.string().optional(),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    await requirePlanFeature(req, 'inventory')
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const item = await db.inventory.findUnique({ where: { id } })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Inventory item not found.', 404)

    const currentStock = Number(item.current_stock) || 0
    const newStock = currentStock + parsed.data.quantity_change

    const updated = await db.inventory.update({ where: { id }, data: { current_stock: newStock } })

    await writeAuditLog({
      request: req, action: 'inventory.stock_adjust', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'inventory', resource_id: id,
      new_value: { quantity_change: parsed.data.quantity_change, new_stock: newStock },
    })

    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
