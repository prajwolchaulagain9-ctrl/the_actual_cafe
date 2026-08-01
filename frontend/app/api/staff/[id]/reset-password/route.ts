import { NextRequest } from 'next/server'
import { requireCafeManager, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { hashToken } from '@/lib/auth'
import { redis } from '@/lib/redis'
import { writeAuditLog } from '@/lib/audit'
import crypto from 'crypto'

const SETUP_TOKEN_TTL_SECONDS = 24 * 60 * 60

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireCafeManager(req)

    const staff = await db.user.findUnique({ where: { id } })
    if (!staff || staff.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Staff not found.', 404)

    const setupToken = crypto.randomBytes(16).toString('hex')
    await redis.set(`setup-token:${hashToken(setupToken)}`, staff.id, 'EX', SETUP_TOKEN_TTL_SECONDS)

    await writeAuditLog({
      request: req, action: 'staff.password_reset_issued', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: staff.id,
    })

    return jsonSuccess({ setup_link: `/auth/setup?token=${setupToken}` })
  } catch (e) {
    return handleError(e)
  }
}
