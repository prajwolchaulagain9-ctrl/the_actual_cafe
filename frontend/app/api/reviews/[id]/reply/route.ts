import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const Schema = z.object({ owner_reply: z.string().min(1) })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const review = await db.review.findUnique({ where: { id } })
    if (!review || review.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Review not found.', 404)

    const updated = await db.review.update({
      where: { id },
      data: { owner_reply: parsed.data.owner_reply, replied_at: new Date() },
    })
    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
