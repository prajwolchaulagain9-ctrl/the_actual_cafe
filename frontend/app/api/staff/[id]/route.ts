import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const UpdateStaffSchema = z.object({
  name: z.string().max(100).optional(),
  phone: z.string().max(15).optional(),
  role: z.enum(['staff', 'waiter', 'kitchen_staff', 'cashier', 'branch_admin', 'admin']).optional(),
  staff_id: z.string().max(10).optional(),
})

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireCafeManager(req)
    const staff = await db.user.findUnique({
      where: { id },
      select: {
        id: true, name: true, email: true, phone: true, role: true,
        is_active: true, cafe_id: true, created_at: true, staff_id: true,
        failed_login_attempts: true, locked_until: true, can_view_analytics: true,
      },
    })
    if (!staff || staff.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Staff not found.', 404)
    return jsonSuccess(staff)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireCafeManager(req)
    const staff = await db.user.findUnique({ where: { id } })
    if (!staff || staff.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Staff not found.', 404)

    const body = await req.json()
    const parsed = UpdateStaffSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const updated = await db.user.update({
      where: { id },
      data: parsed.data,
      select: {
        id: true, name: true, email: true, phone: true, role: true,
        is_active: true, staff_id: true, can_view_analytics: true,
      },
    })

    await writeAuditLog({
      request: req, action: 'staff.update', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: id,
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
    const user = await requireCafeManager(req)
    if (id === user.id) return jsonError('FORBIDDEN', 'Cannot delete yourself.', 403)
    const staff = await db.user.findUnique({ where: { id } })
    if (!staff || staff.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Staff not found.', 404)

    await db.user.update({ where: { id }, data: { is_active: false } })

    await writeAuditLog({
      request: req, action: 'staff.delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: id,
      old_value: { name: staff.name },
    })

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
