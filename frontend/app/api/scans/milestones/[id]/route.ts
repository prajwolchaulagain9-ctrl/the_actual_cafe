import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    await requireStaff(req)
    const body = await req.json()
    const milestone = await db.streakMilestone.findUnique({ where: { id } })
    if (!milestone) return jsonError('NOT_FOUND', 'Milestone not found.', 404)

    const data: Record<string, unknown> = {}
    if (body.day_number !== undefined) data.day_number = body.day_number
    if (body.points_reward !== undefined) data.points_reward = body.points_reward
    if (body.is_active !== undefined) data.is_active = body.is_active
    if (body.reset_after !== undefined) data.reset_after = body.reset_after

    const updated = await db.streakMilestone.update({ where: { id }, data })
    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    await requireStaff(req)
    const milestone = await db.streakMilestone.findUnique({ where: { id } })
    if (!milestone) return jsonError('NOT_FOUND', 'Milestone not found.', 404)
    await db.streakMilestone.delete({ where: { id } })
    return jsonSuccess({ success: true })
  } catch (e) {
    return handleError(e)
  }
}
