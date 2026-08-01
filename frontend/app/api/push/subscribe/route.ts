import { NextRequest, NextResponse } from 'next/server'
import { requireStaff, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const SubscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
})

export async function POST(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const body = await req.json()
    const parsed = SubscribeSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const { endpoint, keys } = parsed.data
    const userAgent = req.headers.get('user-agent')?.slice(0, 255) ?? null

    await db.pushSubscription.upsert({
      where: { endpoint },
      create: {
        user_id: user.id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: userAgent,
      },
      update: {
        user_id: user.id,
        p256dh: keys.p256dh,
        auth: keys.auth,
        last_seen_at: new Date(),
      },
    })

    return new NextResponse(null, { status: 204 })
  } catch (e) {
    return handleError(e)
  }
}
