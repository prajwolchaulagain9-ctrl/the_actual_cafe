import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import crypto from 'crypto'

const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')

export async function GET(req: NextRequest) {
  try {
    const user = await requireCafeManager(req)
    const cafe = await db.cafe.findUnique({ where: { id: user.cafe_id! }, include: { settings: true } })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)
    return jsonSuccess({ code: cafe.waiter_access_code, cafe: { id: cafe.id, name: cafe.name, logo_url: cafe.settings?.logo_url ?? null } })
  } catch (e) { return handleError(e) }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireCafeManager(req)
    const body = await req.json().catch(() => ({}))
    const raw = typeof body.code === 'string' ? body.code : ''
    const code = normalize(raw)
    if (!/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$/.test(code)) return jsonError('VALIDATION_ERROR', 'Use 3–32 letters, numbers, or hyphens.', 422)
    const conflict = await db.cafe.findFirst({ where: { waiter_access_code: code, NOT: { id: user.cafe_id! } }, select: { id: true } })
    if (conflict) return jsonError('CONFLICT', 'That café code is already in use.', 409)
    const cafe = await db.cafe.update({ where: { id: user.cafe_id! }, data: { waiter_access_code: code }, include: { settings: true } })
    return jsonSuccess({ code: cafe.waiter_access_code, cafe: { id: cafe.id, name: cafe.name, logo_url: cafe.settings?.logo_url ?? null } })
  } catch (e) { return handleError(e) }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireCafeManager(req)
    const code = `cafe-${crypto.randomBytes(5).toString('hex')}`
    const cafe = await db.cafe.update({ where: { id: user.cafe_id! }, data: { waiter_access_code: code } })
    return jsonSuccess({ code: cafe.waiter_access_code })
  } catch (e) { return handleError(e) }
}
