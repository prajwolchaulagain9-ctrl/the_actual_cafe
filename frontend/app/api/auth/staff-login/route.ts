import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { jsonError, handleError } from '@/lib/api-utils'
import { timingSafeVerify, signAccessToken, signRefreshToken, hashToken } from '@/lib/auth'
import { redis } from '@/lib/redis'
import { writeAuditLog } from '@/lib/audit'
import { rateLimitByIp, rateLimitedResponse } from '@/lib/rate-limit'
import { z } from 'zod'
import crypto from 'crypto'

const MAX_ATTEMPTS_SOFT = 5
const MAX_ATTEMPTS_HARD = 10
const SOFT_LOCK_MINUTES = 15

const StaffLoginSchema = z.object({
  staff_id: z.string(),
  password: z.string(),
  cafe_id: z.string(),
})

export async function POST(req: NextRequest) {
  try {
    const { limited } = await rateLimitByIp(req, 'staff-login', 15, 60)
    if (limited) return rateLimitedResponse()

    const body = await req.json()
    const parsed = StaffLoginSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', 'Invalid input.', 422)

    const { staff_id, password, cafe_id } = parsed.data
    const user = await db.user.findFirst({
      where: { staff_id: staff_id.toUpperCase(), cafe_id, is_active: true },
    })

    if (!user) {
      await timingSafeVerify(password, null)
      return jsonError('INVALID_CREDENTIALS', 'Invalid staff ID or password.', 401)
    }

    if (user.locked_until && user.locked_until > new Date()) {
      const remainingMs = user.locked_until.getTime() - Date.now()
      const remainingMin = Math.ceil(remainingMs / 60000)
      return jsonError('ACCOUNT_LOCKED', `Account locked. Try again in ${remainingMin} minutes.`, 423)
    }

    const passwordValid = await timingSafeVerify(password, user.password_hash)
    if (!passwordValid) {
      const newAttempts = user.failed_login_attempts + 1
      const updateData: Record<string, unknown> = { failed_login_attempts: newAttempts }
      if (newAttempts >= MAX_ATTEMPTS_HARD) {
        updateData.locked_until = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
        updateData.is_active = false
      } else if (newAttempts >= MAX_ATTEMPTS_SOFT) {
        updateData.locked_until = new Date(Date.now() + SOFT_LOCK_MINUTES * 60 * 1000)
      }
      await db.user.update({ where: { id: user.id }, data: updateData })
      await writeAuditLog({
        request: req, action: 'auth.staff_login_failed', status: 'failure',
        actor_id: user.id, actor_role: user.role,
        resource_type: 'user', resource_id: user.id,
        new_value: { attempts: newAttempts },
      })
      return jsonError('INVALID_CREDENTIALS', 'Invalid staff ID or password.', 401)
    }

    const payload = { sub: user.id, role: user.role, cafe_id: user.cafe_id, force_password_change: user.force_password_change }
    const accessToken = await signAccessToken(payload)
    const refreshToken = await signRefreshToken(payload)
    const csrfToken = crypto.randomBytes(32).toString('hex')
    await redis.set(`refresh:${user.id}`, hashToken(refreshToken), 'EX', 7 * 24 * 60 * 60)

    await db.user.update({
      where: { id: user.id },
      data: { failed_login_attempts: 0, locked_until: null, last_login_at: new Date() },
    })

    await writeAuditLog({
      request: req, action: 'auth.staff_login_success', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: user.id,
    })

    const res = NextResponse.json({
      access_token: accessToken,
      refresh_token: refreshToken,
      force_password_change: user.force_password_change,
      user: { id: user.id, name: user.name, role: user.role, cafe_id: user.cafe_id, staff_id: user.staff_id },
    })

    const isProduction = process.env.NODE_ENV === 'production'
    res.cookies.set('access_token', accessToken, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/', maxAge: 30 * 60 })
    res.cookies.set('refresh_token', refreshToken, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 })
    res.cookies.set('csrf_token', csrfToken, { httpOnly: false, secure: isProduction, sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 })
    return res
  } catch (e) {
    return handleError(e)
  }
}
