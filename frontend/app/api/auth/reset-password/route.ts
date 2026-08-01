import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { hashPassword, enforcePasswordPolicy, rememberPassword } from '@/lib/auth'
import { rateLimitByIp, rateLimitedResponse } from '@/lib/rate-limit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  new_password: z.string().min(8),
})

export async function POST(req: NextRequest) {
  try {
    const { limited } = await rateLimitByIp(req, 'reset-pwd', 5, 300)
    if (limited) return rateLimitedResponse()

    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const { email, code, new_password } = parsed.data
    const normalizedEmail = email.toLowerCase()

    const otp = await db.otpCode.findFirst({
      where: { email: normalizedEmail, purpose: 'password_reset', used: false, expires_at: { gt: new Date() } },
      orderBy: { created_at: 'desc' },
    })
    if (!otp || otp.code !== code) return jsonError('INVALID_OTP', 'Invalid or expired reset code.', 400)

    const user = await db.user.findFirst({ where: { email: normalizedEmail } })
    if (!user) return jsonError('NOT_FOUND', 'User not found.', 404)

    const policyErrors = enforcePasswordPolicy(new_password, user.name, user.email)
    if (policyErrors.length > 0) {
      return jsonError('WEAK_PASSWORD', policyErrors.join(' '), 400)
    }

    const newHash = await hashPassword(new_password)

    await db.$transaction([
      db.otpCode.update({ where: { id: otp.id }, data: { used: true } }),
      db.user.update({
        where: { id: user.id },
        data: {
          password_hash: newHash,
          force_password_change: false,
          password_changed_at: new Date(),
          failed_login_attempts: 0,
          locked_until: null,
        },
      }),
    ])

    await rememberPassword(user.id, newHash)

    await writeAuditLog({
      request: req, action: 'auth.reset_password', status: 'success',
      actor_id: user.id, resource_type: 'user', resource_id: user.id,
    })

    return jsonSuccess({ message: 'Password reset successfully.' })
  } catch (e) {
    return handleError(e)
  }
}
