import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, requirePlanFeature, resolveBranchId, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const CreateInventorySchema = z.object({
  name: z.string().max(100),
  unit: z.string().max(30),
  current_stock: z.number().optional(),
  min_threshold: z.number().optional(),
  cost_per_unit: z.number().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    await requirePlanFeature(req, 'inventory')
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess([])

    const items = await db.inventory.findMany({
      where: { cafe_id: cafeId },
      orderBy: { name: 'asc' },
    })
    return jsonSuccess(items)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    await requirePlanFeature(req, 'inventory')
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'No cafe assigned.', 403)

    const body = await req.json()
    const parsed = CreateInventorySchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const item = await db.inventory.create({
      data: { ...parsed.data, cafe_id: cafeId },
    })

    await writeAuditLog({
      request: req, action: 'inventory.create', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'inventory', resource_id: item.id,
      new_value: { name: parsed.data.name },
    })

    return jsonSuccess(item, 201)
  } catch (e) {
    return handleError(e)
  }
}
