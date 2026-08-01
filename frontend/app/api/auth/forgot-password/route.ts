import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { sendOtpEmail } from '@/lib/email'
import { rateLimitByIp, rateLimitedResponse } from '@/lib/rate-limit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({ email: z.string().email() })

export async function POST(req: NextRequest) {
  try {
    const { limited } = await rateLimitByIp(req, 'forgot-pwd', 5, 300)
    if (limited) return rateLimitedResponse()

    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const email = parsed.data.email.toLowerCase()
    const user = await db.user.findFirst({ where: { email } })

    if (user) {
      await db.otpCode.updateMany({ where: { email, purpose: 'password_reset', used: false }, data: { used: true } })

      const code = String(Math.floor(100000 + Math.random() * 900000))
      await db.otpCode.create({
        data: { email, code, purpose: 'password_reset', expires_at: new Date(Date.now() + 10 * 60 * 1000) },
      })

      const sent = await sendOtpEmail(email, code, 'password_reset')
      if (!sent) {
        console.log(`[FORGOT-PASSWORD] Fallback — Reset code for ${email}: ${code}`)
      }

      await writeAuditLog({
        request: req, action: 'auth.forgot_password', status: 'success',
        actor_id: user.id, resource_type: 'user', resource_id: user.id,
      })
    }

    return jsonSuccess({ message: 'If that email exists, a reset code has been sent.' })
  } catch (e) {
    return handleError(e)
  }
}
