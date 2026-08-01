import { NextRequest, NextResponse } from 'next/server'
import { requireUser, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const UnsubscribeSchema = z.object({
  endpoint: z.string().url(),
})

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const body = await req.json()
    const parsed = UnsubscribeSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    await db.pushSubscription.deleteMany({
      where: { endpoint: parsed.data.endpoint, user_id: user.id },
    })

    return new NextResponse(null, { status: 204 })
  } catch (e) {
    return handleError(e)
  }
}
