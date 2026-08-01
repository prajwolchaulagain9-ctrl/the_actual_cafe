import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const expense = await db.expense.findUnique({ where: { id } })
    if (!expense || expense.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Expense not found.', 404)
    return jsonSuccess(expense)
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const expense = await db.expense.findUnique({ where: { id } })
    if (!expense || expense.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Expense not found.', 404)

    const body = await req.json()
    const data: Record<string, unknown> = {}
    const fields = ['category', 'amount', 'description', 'date']
    for (const f of fields) {
      if (body[f] !== undefined) data[f] = f === 'date' ? new Date(body[f]) : body[f]
    }

    const updated = await db.expense.update({ where: { id }, data })

    await writeAuditLog({
      request: req, action: 'expense.update', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'expense', resource_id: id,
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
    const expense = await db.expense.findUnique({ where: { id } })
    if (!expense || expense.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Expense not found.', 404)
    await db.expense.delete({ where: { id } })

    await writeAuditLog({
      request: req, action: 'expense.delete', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'expense', resource_id: id,
    })

    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
