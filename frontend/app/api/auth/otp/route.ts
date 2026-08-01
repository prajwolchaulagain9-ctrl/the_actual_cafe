import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { sendOtpEmail } from '@/lib/email'
import { rateLimitByIp, rateLimitedResponse } from '@/lib/rate-limit'
import { z } from 'zod'

const OtpSendSchema = z.object({
  email: z.string().email(),
  purpose: z.enum(['email_verify', 'password_reset']),
})

const OtpVerifySchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  purpose: z.string(),
})

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export async function POST(req: NextRequest) {
  try {
    const { limited } = await rateLimitByIp(req, 'otp', 10, 300)
    if (limited) return rateLimitedResponse()

    const { searchParams } = new URL(req.url)
    const action = searchParams.get('action') ?? 'send'

    if (action === 'verify') {
      const body = await req.json()
      const parsed = OtpVerifySchema.safeParse(body)
      if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

      const { email, code, purpose } = parsed.data
      const otp = await db.otpCode.findFirst({
        where: { email: email.toLowerCase(), purpose, used: false, expires_at: { gt: new Date() } },
        orderBy: { created_at: 'desc' },
      })
      if (!otp || otp.code !== code) return jsonError('INVALID_OTP', 'Invalid or expired code.', 400)
      await db.otpCode.update({ where: { id: otp.id }, data: { used: true } })
      return jsonSuccess({ message: 'Code verified successfully.' })
    }

    const body = await req.json()
    const parsed = OtpSendSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const { email, purpose } = parsed.data
    const normalizedEmail = email.toLowerCase()

    if (purpose === 'password_reset') {
      const user = await db.user.findFirst({ where: { email: normalizedEmail } })
      if (!user) return jsonSuccess({ message: 'If that email exists, a code has been sent.' })
    }

    await db.otpCode.updateMany({
      where: { email: normalizedEmail, purpose, used: false },
      data: { used: true },
    })

    const code = generateOtp()
    const expires_at = new Date(Date.now() + 10 * 60 * 1000)
    await db.otpCode.create({ data: { email: normalizedEmail, code, purpose, expires_at } })

    const sent = await sendOtpEmail(normalizedEmail, code, purpose)
    if (!sent) {
      console.log(`[OTP] Fallback — ${purpose} code for ${normalizedEmail}: ${code}`)
    }

    return jsonSuccess({ message: 'A verification code has been sent to your email.' })
  } catch (e) {
    return handleError(e)
  }
}
