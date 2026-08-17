import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'
import crypto from 'crypto'
import { z } from 'zod'

const Schema = z.object({
  cafe_name: z.string().min(1),
  owner_name: z.string().min(1),
  owner_email: z.string().email(),
  owner_phone: z.string().optional(),
  password: z.string().min(8),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const existing = await db.user.findFirst({ where: { email: parsed.data.owner_email.toLowerCase() } })
    if (existing) return jsonError('CONFLICT', 'An account with this email already exists.', 409)

    const brandSlug = parsed.data.cafe_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)
    const password_hash = await hashPassword(parsed.data.password)

    const brand = await db.cafeBrand.create({
      data: { name: parsed.data.cafe_name, slug: `${brandSlug}-${Date.now().toString(36)}` },
    })

    const cafe = await db.cafe.create({
      data: {
        brand_id: brand.id,
        name: parsed.data.cafe_name,
        slug: `${brandSlug}-${Date.now().toString(36)}`,
        waiter_access_code: `cafe-${crypto.randomBytes(5).toString('hex')}`,
        admin_login_token: crypto.randomBytes(32).toString('hex'),
        plan_tier: 'trial',
        plan_expires_at: new Date(Date.now() + 14 * 86400000),
      },
    })

    const owner = await db.user.create({
      data: {
        name: parsed.data.owner_name,
        email: parsed.data.owner_email.toLowerCase(),
        password_hash,
        role: 'cafe_owner',
        phone: parsed.data.owner_phone,
        cafe_id: cafe.id,
      },
    })

    await db.cafeBrand.update({ where: { id: brand.id }, data: { owner_user_id: owner.id } })

    await db.cafeSettings.create({
      data: { cafe_id: cafe.id, cafe_name: parsed.data.cafe_name, customer_theme: {} },
    })

    return jsonSuccess({
      message: 'Cafe registered successfully.',
      cafe_id: cafe.id,
      admin_login_token: cafe.admin_login_token,
    }, 201)
  } catch (e) {
    return handleError(e)
  }
}
