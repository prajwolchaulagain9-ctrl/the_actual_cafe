import { NextRequest, NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { redis } from '@/lib/redis'
import { db } from '@/lib/db'
import { signAccessToken, signRefreshToken, hashToken } from '@/lib/auth'
import { jsonError } from '@/lib/api-utils'
import crypto from 'crypto'

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY ?? process.env.JWT_SECRET ?? 'change-me-in-production')

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const ticket = body.ticket as string | undefined
    if (!ticket) return jsonError('VALIDATION_ERROR', 'Missing ticket.', 422)

    let payload
    try {
      const { payload: decoded } = await jwtVerify(ticket, JWT_SECRET)
      payload = decoded
    } catch {
      return jsonError('INVALID_TICKET', 'Ticket expired or invalid.', 401)
    }

    if (payload.conflict) {
      return jsonError('CONFLICT', 'This Google account is already linked to another role. Use customer login for table access, or owner/staff login for the dashboard.', 409)
    }

    const userId = payload.sub as string
    if (!userId) return jsonError('INVALID_TICKET', 'Ticket expired or invalid.', 401)

    const user = await db.user.findUnique({ where: { id: userId } })
    if (!user || !user.is_active) {
      return jsonError('NOT_FOUND', 'User not found or inactive.', 404)
    }

    const isCustomer = user.role === 'customer'
    const tokenPayload = {
      sub: user.id,
      role: user.role,
      cafe_id: user.cafe_id,
      force_password_change: false,
    }

    const accessToken = await signAccessToken(tokenPayload, isCustomer)
    const refreshToken = await signRefreshToken(tokenPayload)
    const refreshHash = hashToken(refreshToken)
    const csrfToken = crypto.randomBytes(32).toString('hex')

    await redis.set(`refresh:${user.id}`, refreshHash, 'EX', 7 * 24 * 60 * 60)

    const res = NextResponse.json({
      message: 'OAuth sign-in complete.',
      user: { id: user.id, name: user.name, role: user.role, cafe_id: user.cafe_id, phone: user.phone },
    })

    const isProduction = process.env.NODE_ENV === 'production'

    res.cookies.set('access_token', accessToken, {
      httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/',
      maxAge: isCustomer ? 60 * 60 : 30 * 60,
    })
    res.cookies.set('refresh_token', refreshToken, {
      httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/',
      maxAge: 7 * 24 * 60 * 60,
    })
    res.cookies.set('csrf_token', csrfToken, {
      httpOnly: false, secure: isProduction, sameSite: 'lax', path: '/',
      maxAge: 7 * 24 * 60 * 60,
    })

    return res
  } catch (e) {
    console.error('[OAuth Complete Error]', e)
    return jsonError('INTERNAL_ERROR', 'Something went wrong.', 500)
  }
}
