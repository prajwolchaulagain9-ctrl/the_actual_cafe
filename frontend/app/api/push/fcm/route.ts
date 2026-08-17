import { NextRequest, NextResponse } from 'next/server'
import { requireStaff, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

/**
 * FCM device registration for the native Flutter apps.
 *
 * Mirrors /api/push/subscribe, which serves the web app's web-push. Both exist
 * side by side: lib/push.ts fans out to each, so a cafe running the web app and
 * the mobile app at once alerts on both.
 */
const RegisterSchema = z.object({
  token: z.string().min(1).max(512),
  platform: z.enum(['android', 'ios']),
  device_label: z.string().max(100).optional(),
  device_id: z.string().min(8).max(128).optional(),
})

export async function POST(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const body = await req.json()
    const parsed = RegisterSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const { token, platform, device_label, device_id } = parsed.data

    // Upsert on the token: FCM reissues a token when an app is restored to a
    // new device, and the same token must never belong to two users. Rebinding
    // to the current user is what stops a waiter receiving alerts on a phone
    // another staff member now carries.
    await db.fcmToken.upsert({
      where: { token },
      create: {
        user_id: user.id,
        token,
        platform,
        device_label: device_label ?? null,
        device_id: device_id ?? null,
      },
      update: {
        user_id: user.id,
        platform,
        device_label: device_label ?? null,
        device_id: device_id ?? null,
        last_seen_at: new Date(),
      },
    })

    return new NextResponse(null, { status: 204 })
  } catch (e) {
    return handleError(e)
  }
}

const UnregisterSchema = z.object({ token: z.string().min(1).max(512) })

export async function DELETE(req: NextRequest) {
  try {
    // requireStaff, not requireUser: only a signed-in staff member can drop a
    // registration, so a token cannot be unregistered by a third party.
    await requireStaff(req)
    const body = await req.json().catch(() => ({}))
    const parsed = UnregisterSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    // deleteMany, not delete: logging out twice must not 404.
    await db.fcmToken.deleteMany({ where: { token: parsed.data.token } })
    return new NextResponse(null, { status: 204 })
  } catch (e) {
    return handleError(e)
  }
}
