import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { z } from 'zod'

const CreateSchema = z.object({
  order_id: z.string().optional(),
  menu_item_id: z.string().optional(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(1),
})

const ModerateSchema = z.object({
  review_id: z.string(),
  action: z.enum(['publish', 'hide']),
})

const ReplySchema = z.object({
  review_id: z.string(),
  reply: z.string().min(1),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const cafeId = user.cafe_id

    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')

    const where: Record<string, unknown> = {}
    if (cafeId) where.cafe_id = cafeId
    if (status) where.status = status

    const reviews = await db.review.findMany({
      where,
      include: { customer_user: { select: { name: true } } },
      orderBy: { created_at: 'desc' },
    })

    const result = reviews.map(r => ({
      ...r,
      customer_name: r.customer_user?.name ?? null,
      customer_user: undefined,
    }))

    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)

    const { searchParams } = new URL(req.url)
    const action = searchParams.get('action')

    if (action === 'moderate') {
      const body = await req.json()
      const parsed = ModerateSchema.safeParse(body)
      if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)
      const review = await db.review.update({
        where: { id: parsed.data.review_id },
        data: { status: parsed.data.action === 'publish' ? 'published' : 'hidden' },
      })
      return jsonSuccess({ review })
    }

    if (action === 'reply') {
      const body = await req.json()
      const parsed = ReplySchema.safeParse(body)
      if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)
      const review = await db.review.update({
        where: { id: parsed.data.review_id },
        data: { owner_reply: parsed.data.reply, replied_by_id: user.id, replied_at: new Date() },
      })
      return jsonSuccess({ review })
    }

    // Create review
    const body = await req.json()
    const parsed = CreateSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    if (parsed.data.order_id) {
      const existing = await db.review.findFirst({ where: { order_id: parsed.data.order_id } })
      if (existing) return jsonError('DUPLICATE', 'Review already submitted for this order.', 409)
    }

    // Determine cafe_id from order or require it
    let cafe_id: string | undefined
    if (parsed.data.order_id) {
      const order = await db.order.findUnique({ where: { id: parsed.data.order_id } })
      if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)
      cafe_id = order.cafe_id
    } else if (user.cafe_id) {
      cafe_id = user.cafe_id
    }
    if (!cafe_id) return jsonError('VALIDATION_ERROR', 'Unable to determine cafe.', 422)

    const review = await db.review.create({
      data: {
        order_id: parsed.data.order_id,
        menu_item_id: parsed.data.menu_item_id,
        cafe_id,
        customer_user_id: user.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        status: 'pending',
      },
    })

    return jsonSuccess({ review }, 201)
  } catch (e) {
    return handleError(e)
  }
}
