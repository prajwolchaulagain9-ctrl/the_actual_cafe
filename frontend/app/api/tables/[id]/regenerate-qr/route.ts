import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import crypto from 'crypto'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const table = await db.table.findUnique({ where: { id } })
    if (!table || table.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Table not found.', 404)

    const newToken = crypto.randomBytes(16).toString('hex')
    const updated = await db.table.update({ where: { id }, data: { qr_token: newToken } })
    return jsonSuccess({ qr_token: updated.qr_token })
  } catch (e) {
    return handleError(e)
  }
}
