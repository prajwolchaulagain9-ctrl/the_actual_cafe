import { NextRequest, NextResponse } from 'next/server'
import { requireUser, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { hashPassword, enforcePasswordPolicy, rememberPassword, signAccessToken, signRefreshToken, hashToken, getTokenFromHeader, verifyToken } from '@/lib/auth'
import { redis } from '@/lib/redis'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'
import crypto from 'crypto'

const Schema = z.object({ new_password: z.string().min(8), token: z.string().min(1).optional() })

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null)
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    // Setup-link flow: the caller is logged out and holds a one-time token.
    if (parsed.data.token) {
      const redisKey = `setup-token:${hashToken(parsed.data.token)}`
      const userId = await redis.get(redisKey)
      if (!userId) return jsonError('INVALID_TOKEN', 'This link has expired. Please request a new one.', 401)

      const target = await db.user.findUnique({ where: { id: userId } })
      if (!target) {
        await redis.del(redisKey)
        return jsonError('NOT_FOUND', 'Item not found.', 404)
      }

      const tokenPolicyErrors = enforcePasswordPolicy(parsed.data.new_password, target.name, target.email)
      if (tokenPolicyErrors.length > 0) {
        return jsonError('WEAK_PASSWORD', tokenPolicyErrors.join(' '), 400)
      }

      const newHash = await hashPassword(parsed.data.new_password)
      await db.user.update({
        where: { id: target.id },
        data: {
          password_hash: newHash,
          force_password_change: false,
          password_changed_at: new Date(),
          failed_login_attempts: 0,
          locked_until: null,
        },
      })
      await rememberPassword(target.id, newHash)
      await redis.del(redisKey)

      await writeAuditLog({
        request: req, action: 'auth.setup_token_used', status: 'success',
        actor_id: target.id, actor_role: target.role,
        resource_type: 'user', resource_id: target.id,
      })

      return NextResponse.json({ message: 'Password setup complete. Please log in.' })
    }

    // Authenticated flow: the caller already has a session (e.g. forced password change).
    const user = await requireUser(req)

    const policyErrors = enforcePasswordPolicy(parsed.data.new_password, user.name, user.email)
    if (policyErrors.length > 0) {
      return jsonError('WEAK_PASSWORD', policyErrors.join(' '), 400)
    }

    const password_hash = await hashPassword(parsed.data.new_password)
    await db.user.update({
      where: { id: user.id },
      data: { password_hash, force_password_change: false, password_changed_at: new Date() },
    })
    await rememberPassword(user.id, password_hash)

    const bearerToken = getTokenFromHeader(req.headers.get('authorization'))
    const verified = bearerToken ? await verifyToken(bearerToken).catch(() => null) : null
    const deviceId = typeof verified?.device_id === 'string' ? verified.device_id : null
    const isCustomer = user.role === 'customer'
    const payload = { sub: user.id, role: user.role, cafe_id: user.cafe_id, force_password_change: false, ...(deviceId ? { device_id: deviceId } : {}) }
    const accessToken = await signAccessToken(payload, isCustomer)
    const refreshToken = await signRefreshToken(payload)
    const csrfToken = crypto.randomBytes(32).toString('hex')
    const refreshHash = hashToken(refreshToken)
    if (deviceId) {
      await db.deviceSession.updateMany({
        where: { user_id: user.id, device_id: deviceId, revoked_at: null },
        data: { refresh_hash: refreshHash, last_seen_at: new Date() },
      })
    } else {
      await redis.set(`refresh:${user.id}`, refreshHash, 'EX', 7 * 24 * 60 * 60)
    }

    await writeAuditLog({
      request: req, action: 'auth.setup_password', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: user.id,
    })

    const res = NextResponse.json({
      message: 'Password set successfully.',
      access_token: accessToken,
      refresh_token: refreshToken,
    })
    const isProduction = process.env.NODE_ENV === 'production'
    res.cookies.set('access_token', accessToken, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/', maxAge: isCustomer ? 60 * 60 : 30 * 60 })
    res.cookies.set('refresh_token', refreshToken, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 })
    res.cookies.set('csrf_token', csrfToken, { httpOnly: false, secure: isProduction, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 })
    return res
  } catch (e) {
    return handleError(e)
  }
}
