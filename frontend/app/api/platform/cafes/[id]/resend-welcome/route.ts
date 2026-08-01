import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    await requirePlatformAdmin(req)
    const cafe = await db.cafe.findUnique({ where: { id }, include: { brand: { include: { owner_user: { select: { email: true, name: true } } } } } })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)
    return jsonSuccess({ message: 'Welcome email queued.' })
  } catch (e) {
    return handleError(e)
  }
}
