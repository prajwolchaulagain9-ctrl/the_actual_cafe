import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const Schema = z.object({ note: z.string().min(1) })

export async function POST(req: NextRequest, { params }: { params: Promise<{ customerId: string }> }) {
  try {
    const { customerId } = await params
    const user = await requireStaff(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const customer = await db.customer.findUnique({ where: { id: customerId } })
    if (!customer || customer.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Customer not found.', 404)

    const updated = await db.customer.update({
      where: { id: customerId },
      data: {
        crm_note: parsed.data.note,
        crm_note_updated_at: new Date(),
        crm_note_updated_by: user.name ?? user.id,
      },
    })
    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
