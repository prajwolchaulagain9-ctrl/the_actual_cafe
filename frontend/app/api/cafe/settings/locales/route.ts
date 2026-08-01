import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('NOT_FOUND', 'No cafe.', 404)
    const settings = await db.cafeSettings.findFirst({ where: { cafe_id: user.cafe_id } })
    const locales = (settings as Record<string, unknown>)?.enabled_locales ?? ['en']
    return jsonSuccess({ locales })
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('NOT_FOUND', 'No cafe.', 404)
    const body = await req.json()
    const { locales } = body
    if (!Array.isArray(locales)) return jsonError('VALIDATION_ERROR', 'locales must be an array.', 422)

    const settings = await db.cafeSettings.findFirst({ where: { cafe_id: user.cafe_id } })
    if (settings) {
      await db.cafeSettings.update({ where: { id: settings.id }, data: { customer_theme: { ...(settings.customer_theme as Record<string, unknown> ?? {}), enabled_locales: locales } } })
    }
    return jsonSuccess({ locales })
  } catch (e) {
    return handleError(e)
  }
}
