import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    await requireUser(req)
    const milestones = await db.streakMilestone.findMany({ orderBy: { day_number: 'asc' } })
    return jsonSuccess(milestones)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser(req)
    const body = await req.json()

    const milestone = await db.streakMilestone.create({
      data: {
        day_number: body.day_number ?? body.scan_count,
        points_reward: body.points_reward ?? body.reward_value ?? 0,
        is_active: body.is_active ?? true,
        reset_after: body.reset_after ?? 7,
      },
    })
    return jsonSuccess(milestone, 201)
  } catch (e) {
    return handleError(e)
  }
}
