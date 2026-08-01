import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { daysRemaining } from '@/lib/plan-utils'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('NOT_FOUND', 'No cafe associated.', 404)
    const cafe = await db.cafe.findUnique({
      where: { id: user.cafe_id },
      include: { brand: true, settings: true },
    })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)

    return jsonSuccess({
      ...cafe,
      plan_tier: cafe.plan_tier ?? 'trial',
      plan_expires_at: cafe.plan_expires_at?.toISOString() ?? null,
      days_remaining: daysRemaining(cafe.plan_expires_at),
      settings: cafe.settings,
    })
  } catch (e) {
    return handleError(e)
  }
}

async function updateProfile(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('NOT_FOUND', 'No cafe associated.', 404)
    const body = await req.json()

    const { name } = body
    if (name !== undefined) {
      await db.cafe.update({ where: { id: user.cafe_id }, data: { name } })
    }

    const settingsData: Record<string, unknown> = {}
    if (body.address !== undefined) settingsData.address = body.address
    if (body.phone !== undefined) settingsData.phone = body.phone
    if (body.logo_url !== undefined) settingsData.logo_url = body.logo_url
    if (body.timezone !== undefined) settingsData.timezone = body.timezone
    if (body.cafe_name !== undefined) settingsData.cafe_name = body.cafe_name
    if (body.description !== undefined) settingsData.description = body.description
    if (body.email !== undefined) settingsData.email = body.email

    if (Object.keys(settingsData).length > 0) {
      await db.cafeSettings.upsert({
        where: { cafe_id: user.cafe_id },
        update: settingsData,
        create: {
          cafe_id: user.cafe_id,
          cafe_name: (body.cafe_name ?? name ?? '') as string,
          customer_theme: {},
          ...settingsData,
        },
      })
    }

    const updated = await db.cafe.findUnique({
      where: { id: user.cafe_id },
      include: { brand: true, settings: true },
    })

    return jsonSuccess({
      ...updated,
      plan_tier: updated?.plan_tier ?? 'trial',
      plan_expires_at: updated?.plan_expires_at?.toISOString() ?? null,
      days_remaining: daysRemaining(updated?.plan_expires_at ?? null),
    })
  } catch (e) {
    return handleError(e)
  }
}

export { updateProfile as PATCH, updateProfile as PUT }
