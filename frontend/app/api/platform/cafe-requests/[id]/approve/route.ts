import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'
import { sendCafeApprovalEmail } from '@/lib/email'
import { writeAuditLog } from '@/lib/audit'
import { trialExpiresAt } from '@/lib/plan-utils'
import { z } from 'zod'
import crypto from 'crypto'

const Schema = z.object({ temp_password: z.string().min(8), message: z.string().optional() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const admin = await requirePlatformAdmin(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const request = await db.cafeRequest.findUnique({ where: { id } })
    if (!request) return jsonError('NOT_FOUND', 'Request not found.', 404)
    if (request.status !== 'pending') return jsonError('CONFLICT', 'Request already processed.', 409)

    const existingUser = await db.user.findFirst({ where: { email: request.owner_email.toLowerCase() } })
    if (existingUser) return jsonError('CONFLICT', 'Owner email already registered.', 409)

    const password_hash = await hashPassword(parsed.data.temp_password)
    const brandSlug = request.cafe_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)
    const uniqueSuffix = Date.now().toString(36)

    const brand = await db.cafeBrand.create({
      data: { name: request.cafe_name, slug: `${brandSlug}-${uniqueSuffix}` },
    })

    const planTier = request.requested_plan_tier === 'subscribed' ? 'subscribed' : 'trial'
    const cafe = await db.cafe.create({
      data: {
        brand_id: brand.id,
        name: request.cafe_name,
        slug: `${brandSlug}-${uniqueSuffix}-1`,
        waiter_access_code: `cafe-${crypto.randomBytes(5).toString('hex')}`,
        admin_login_token: crypto.randomBytes(32).toString('hex'),
        plan_tier: planTier,
        plan_expires_at: trialExpiresAt(),
        max_tables: request.table_count ?? 20,
      },
    })

    const owner = await db.user.create({
      data: {
        name: request.owner_name,
        email: request.owner_email.toLowerCase(),
        password_hash,
        role: 'cafe_owner',
        phone: request.owner_phone,
        cafe_id: cafe.id,
        staff_id: 'S001',
        force_password_change: true,
      },
    })

    await db.cafeBrand.update({ where: { id: brand.id }, data: { owner_user_id: owner.id } })

    await db.cafeSettings.create({
      data: {
        cafe_id: cafe.id,
        cafe_name: request.cafe_name,
        address: request.location,
        customer_theme: {},
      },
    })

    await db.cafeRequest.update({
      where: { id },
      data: { status: 'approved', reviewed_by: admin.id, reviewed_at: new Date(), admin_message: parsed.data.message },
    })

    const loginUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.swadlink.com'}/auth/login`
    await sendCafeApprovalEmail({
      toEmail: request.owner_email,
      ownerName: request.owner_name,
      cafeName: request.cafe_name,
      loginUrl,
      loginEmail: request.owner_email,
      temporaryPassword: parsed.data.temp_password,
      adminMessage: parsed.data.message,
    }).catch(e => console.error('[APPROVE] Email send failed:', e))

    await writeAuditLog({
      request: req, action: 'platform.cafe_approve', status: 'success',
      actor_id: admin.id, actor_role: admin.role,
      resource_type: 'cafe_request', resource_id: id,
      new_value: { cafe_id: cafe.id, owner_id: owner.id, plan_tier: planTier },
    })

    return jsonSuccess({ message: 'Cafe approved and created.', cafe_id: cafe.id, owner_id: owner.id })
  } catch (e) {
    return handleError(e)
  }
}
