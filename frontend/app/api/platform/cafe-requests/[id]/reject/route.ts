import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { sendCafeRejectionEmail } from '@/lib/email'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({ message: z.string().optional() })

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

    await db.cafeRequest.update({
      where: { id },
      data: { status: 'rejected', reviewed_by: admin.id, reviewed_at: new Date(), admin_message: parsed.data.message },
    })

    await sendCafeRejectionEmail({
      toEmail: request.owner_email,
      ownerName: request.owner_name,
      cafeName: request.cafe_name,
      adminMessage: parsed.data.message,
    }).catch(e => console.error('[REJECT] Email send failed:', e))

    await writeAuditLog({
      request: req, action: 'platform.cafe_reject', status: 'success',
      actor_id: admin.id, actor_role: admin.role,
      resource_type: 'cafe_request', resource_id: id,
      new_value: { reason: parsed.data.message },
    })

    return jsonSuccess({ message: 'Request rejected.' })
  } catch (e) {
    return handleError(e)
  }
}
