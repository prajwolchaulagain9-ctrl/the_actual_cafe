import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { redis } from '@/lib/redis'
import { verifyToken, signAccessToken, signRefreshToken, hashToken } from '@/lib/auth'
import { jsonError } from '@/lib/api-utils'
import { writeAuditLog } from '@/lib/audit'
import { cookies } from 'next/headers'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    let refreshToken = body.refresh_token
    if (!refreshToken) {
      const cookieStore = await cookies()
      refreshToken = cookieStore.get('refresh_token')?.value
    }
    if (!refreshToken) return jsonError('NOT_AUTHENTICATED', 'No refresh token.', 401)

    const payload = await verifyToken(refreshToken)
    if (!payload.sub || payload.typ !== 'refresh') return jsonError('INVALID_TOKEN', 'Invalid token.', 401)

    const userId = payload.sub as string
    const storedHash = await redis.get(`refresh:${userId}`)
    const currentHash = hashToken(refreshToken)

    if (storedHash && storedHash !== currentHash) {
      await redis.del(`refresh:${userId}`)
      await writeAuditLog({
        request: req, action: 'auth.refresh_reuse_detected', status: 'failure',
        actor_id: userId, resource_type: 'user', resource_id: userId,
        new_value: { reason: 'Token reuse detected — all sessions invalidated' },
      })
      return jsonError('TOKEN_REUSE', 'Security alert: please log in again.', 401)
    }

    if (!storedHash) return jsonError('INVALID_TOKEN', 'Token expired or rotated.', 401)

    const user = await db.user.findUnique({ where: { id: userId } })
    if (!user || !user.is_active) return jsonError('USER_INACTIVE', 'Account inactive.', 401)

    const isCustomer = user.role === 'customer'
    const newPayload = { sub: user.id, role: user.role, cafe_id: user.cafe_id, force_password_change: user.force_password_change }
    const newAccessToken = await signAccessToken(newPayload, isCustomer)
    const newRefreshToken = await signRefreshToken(newPayload)
    await redis.set(`refresh:${user.id}`, hashToken(newRefreshToken), 'EX', 7 * 24 * 60 * 60)

    const res = NextResponse.json({ access_token: newAccessToken, refresh_token: newRefreshToken })
    const isProduction = process.env.NODE_ENV === 'production'
    res.cookies.set('access_token', newAccessToken, {
      httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/',
      maxAge: isCustomer ? 60 * 60 : 30 * 60,
    })
    res.cookies.set('refresh_token', newRefreshToken, {
      httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/',
      maxAge: 7 * 24 * 60 * 60,
    })
    return res
  } catch {
    return jsonError('INVALID_TOKEN', 'Session expired.', 401)
  }
}
