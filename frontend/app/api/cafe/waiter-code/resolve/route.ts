import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'

export async function GET(req: NextRequest) {
  try {
    const code = new URL(req.url).searchParams.get('code')?.trim().toLowerCase()
    if (!code) return jsonError('VALIDATION_ERROR', 'Cafe code is required.', 422)
    const cafe = await db.cafe.findUnique({ where: { waiter_access_code: code }, include: { settings: true } })
    if (!cafe || !cafe.is_active) return jsonError('NOT_FOUND', 'Cafe code not found.', 404)
    return jsonSuccess({ cafe: { id: cafe.id, name: cafe.name, logo_url: cafe.settings?.logo_url ?? null } })
  } catch (e) { return handleError(e) }
}
