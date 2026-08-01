import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { jsonError, handleError } from '@/lib/api-utils'
import { hashPassword, enforcePasswordPolicy, signAccessToken, signRefreshToken, hashToken } from '@/lib/auth'
import { redis } from '@/lib/redis'
import { rateLimitByIp, rateLimitedResponse } from '@/lib/rate-limit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'
import crypto from 'crypto'

const RegisterSchema = z.object({
  name: z.string().max(100),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const { limited } = await rateLimitByIp(req, 'register', 10, 300)
    if (limited) return rateLimitedResponse()

    const body = await req.json()
    const parsed = RegisterSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const policyErrors = enforcePasswordPolicy(parsed.data.password, parsed.data.name, parsed.data.email)
    if (policyErrors.length > 0) {
      return jsonError('WEAK_PASSWORD', policyErrors.join(' '), 400)
    }

    const existing = await db.user.findFirst({ where: { email: parsed.data.email.toLowerCase() } })
    if (existing) return jsonError('CONFLICT', 'Email already registered.', 409)

    const password_hash = await hashPassword(parsed.data.password)
    const user = await db.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        password_hash,
        role: 'customer',
        phone: parsed.data.phone,
        is_active: true,
      },
    })

    const payload = { sub: user.id, role: user.role, cafe_id: user.cafe_id }
    const accessToken = await signAccessToken(payload, true)
    const refreshToken = await signRefreshToken(payload)
    const csrfToken = crypto.randomBytes(32).toString('hex')
    await redis.set(`refresh:${user.id}`, hashToken(refreshToken), 'EX', 7 * 24 * 60 * 60)

    await writeAuditLog({
      request: req, action: 'auth.register', status: 'success',
      actor_id: user.id, actor_role: 'customer',
      resource_type: 'user', resource_id: user.id,
    })

    const res = NextResponse.json({
      access_token: accessToken,
      refresh_token: refreshToken,
      user: { id: user.id, name: user.name, role: user.role },
    }, { status: 201 })

    const isProduction = process.env.NODE_ENV === 'production'
    res.cookies.set('access_token', accessToken, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/', maxAge: 60 * 60 })
    res.cookies.set('refresh_token', refreshToken, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 })
    res.cookies.set('csrf_token', csrfToken, { httpOnly: false, secure: isProduction, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 })
    return res
  } catch (e) {
    return handleError(e)
  }
}
