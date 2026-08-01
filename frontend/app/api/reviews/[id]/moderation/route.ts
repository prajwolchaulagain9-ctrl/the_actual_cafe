import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'
import { ReviewStatus } from '@prisma/client'

const statusMap: Record<string, ReviewStatus> = {
  approved: 'published',
  published: 'published',
  hidden: 'hidden',
  flagged: 'pending',
  pending: 'pending',
}

const Schema = z.object({ status: z.string(), reason: z.string().optional() })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireCafeManager(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const review = await db.review.findUnique({ where: { id } })
    if (!review || review.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Review not found.', 404)

    const mappedStatus = statusMap[parsed.data.status] ?? 'pending'
    const updated = await db.review.update({
      where: { id },
      data: { status: mappedStatus },
    })
    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
