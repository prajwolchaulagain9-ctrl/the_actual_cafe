import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const UpdateSchema = z.object({
  code: z.string().max(20).optional(),
  type: z.enum(['percentage', 'flat']).optional(),
  value: z.number().positive().optional(),
  min_order: z.number().min(0).optional(),
  max_uses: z.number().int().nullable().optional(),
  is_active: z.boolean().optional(),
  valid_from: z.string().optional(),
  valid_to: z.string().optional(),
  customer_user_id: z.string().nullable().optional(),
})

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const discount = await db.discount.findUnique({ where: { id } })
    if (!discount || discount.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Discount not found.', 404)
    return jsonSuccess(discount)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const discount = await db.discount.findUnique({ where: { id } })
    if (!discount || discount.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Discount not found.', 404)

    const body = await req.json()
    const parsed = UpdateSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const data: Record<string, unknown> = { ...parsed.data }
    if (parsed.data.code) data.code = parsed.data.code.toUpperCase()
    if (parsed.data.valid_from) data.valid_from = new Date(parsed.data.valid_from)
    if (parsed.data.valid_to) data.valid_to = new Date(parsed.data.valid_to)

    const updated = await db.discount.update({ where: { id }, data })
    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const discount = await db.discount.findUnique({ where: { id } })
    if (!discount || discount.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Discount not found.', 404)

    if (discount.uses_count > 0) {
      await db.discount.update({ where: { id }, data: { is_active: false } })
      return jsonSuccess({ message: 'Discount deactivated (has usage history).' })
    }

    await db.discount.delete({ where: { id } })

    await writeAuditLog({
      request: req, action: 'discount.delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'discount', resource_id: id,
    })

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
