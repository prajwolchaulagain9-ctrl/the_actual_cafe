import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword, timingSafeVerify, signAccessToken, signRefreshToken, hashToken } from '@/lib/auth'
import { redis } from '@/lib/redis'
import { jsonError } from '@/lib/api-utils'
import { writeAuditLog } from '@/lib/audit'
import { rateLimitByIp, rateLimitedResponse } from '@/lib/rate-limit'
import { z } from 'zod'
import crypto from 'crypto'

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
  cafe_id: z.string().optional(),
  intent: z.string().optional(),
})

const MAX_ATTEMPTS_SOFT = 5
const MAX_ATTEMPTS_HARD = 10
const SOFT_LOCK_MINUTES = 15

export async function POST(req: NextRequest) {
  try {
    const { limited } = await rateLimitByIp(req, 'login', 15, 60)
    if (limited) return rateLimitedResponse()

    const body = await req.json()
    const parsed = LoginSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', 'Invalid input.', 422)

    const { email, password, cafe_id, intent } = parsed.data
    const normalizedEmail = email.trim().toLowerCase()

    const users = await db.user.findMany({ where: { email: normalizedEmail } })
    if (!users.length) {
      await timingSafeVerify(password, null)
      return jsonError('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
    }

    const customerIntent = intent === 'customer'
    const sorted = [...users].sort((a, b) =>
      customerIntent
        ? (a.role !== 'customer' ? 1 : 0) - (b.role !== 'customer' ? 1 : 0)
        : (a.role === 'customer' ? 1 : 0) - (b.role === 'customer' ? 1 : 0)
    )

    let matchedUser = null
    for (const candidate of sorted) {
      if (!candidate.is_active) continue
      if (candidate.locked_until && candidate.locked_until > new Date()) {
        const remainingMs = candidate.locked_until.getTime() - Date.now()
        const remainingMin = Math.ceil(remainingMs / 60000)
        return jsonError('ACCOUNT_LOCKED', `Account is locked. Try again in ${remainingMin} minutes.`, 423)
      }

      const passwordValid = await verifyPassword(password, candidate.password_hash)
      if (!passwordValid) {
        const newAttempts = candidate.failed_login_attempts + 1
        const updateData: Record<string, unknown> = { failed_login_attempts: newAttempts }
        if (newAttempts >= MAX_ATTEMPTS_HARD) {
          updateData.locked_until = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
          updateData.is_active = false
        } else if (newAttempts >= MAX_ATTEMPTS_SOFT) {
          updateData.locked_until = new Date(Date.now() + SOFT_LOCK_MINUTES * 60 * 1000)
        }
        await db.user.update({ where: { id: candidate.id }, data: updateData })
        await writeAuditLog({
          request: req, action: 'auth.login_failed', status: 'failure',
          actor_id: candidate.id, actor_role: candidate.role,
          resource_type: 'user', resource_id: candidate.id,
          new_value: { attempts: newAttempts },
        })
        continue
      }

      matchedUser = candidate
      break
    }

    if (!matchedUser) {
      return jsonError('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
    }

    if (cafe_id && matchedUser.cafe_id !== cafe_id) {
      return jsonError('WRONG_CAFE', 'You do not belong to this cafe.', 403)
    }

    const isCustomerRole = matchedUser.role === 'customer'
    const tokenPayload = {
      sub: matchedUser.id,
      role: matchedUser.role,
      cafe_id: matchedUser.cafe_id,
      force_password_change: matchedUser.force_password_change,
    }
    const accessToken = await signAccessToken(tokenPayload, isCustomerRole)
    const refreshToken = await signRefreshToken(tokenPayload)
    const refreshHash = hashToken(refreshToken)
    const csrfToken = crypto.randomBytes(32).toString('hex')

    await redis.set(`refresh:${matchedUser.id}`, refreshHash, 'EX', 7 * 24 * 60 * 60)

    await db.user.update({
      where: { id: matchedUser.id },
      data: { failed_login_attempts: 0, locked_until: null, last_login_at: new Date() },
    })

    await writeAuditLog({
      request: req, action: 'auth.login_success', status: 'success',
      actor_id: matchedUser.id, actor_role: matchedUser.role,
      resource_type: 'user', resource_id: matchedUser.id,
    })

    const res = NextResponse.json({
      access_token: accessToken,
      refresh_token: refreshToken,
      force_password_change: matchedUser.force_password_change,
      user: { id: matchedUser.id, name: matchedUser.name, role: matchedUser.role, cafe_id: matchedUser.cafe_id },
    })

    const isProduction = process.env.NODE_ENV === 'production'

    res.cookies.set('access_token', accessToken, {
      httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/',
      maxAge: isCustomerRole ? 60 * 60 : 30 * 60,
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
    console.error(e)
    return jsonError('INTERNAL_ERROR', 'Something went wrong.', 500)
  }
}
