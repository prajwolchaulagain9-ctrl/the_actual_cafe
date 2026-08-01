import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const Schema = z.object({
  cafe_name: z.string().min(1),
  owner_name: z.string().min(1),
  owner_email: z.string().email(),
  owner_phone: z.string().optional(),
  requested_plan_tier: z.string().default('trial'),
  message: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const existing = await db.cafeRequest.findFirst({ where: { owner_email: parsed.data.owner_email, status: 'pending' } })
    if (existing) return jsonError('CONFLICT', 'A pending request already exists for this email.', 409)

    const request = await db.cafeRequest.create({ data: parsed.data })
    return jsonSuccess(request, 201)
  } catch (e) {
    return handleError(e)
  }
}
