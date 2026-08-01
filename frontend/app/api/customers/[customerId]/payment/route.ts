import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({ amount: z.number().positive(), description: z.string().optional() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ customerId: string }> }) {
  try {
    const { customerId } = await params
    const user = await requireStaff(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const customer = await db.customer.findUnique({ where: { id: customerId } })
    if (!customer || customer.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Customer not found.', 404)

    const transaction = await db.khataTransaction.create({
      data: {
        customer_id: customerId,
        amount: parsed.data.amount,
        type: 'payment',
        description: parsed.data.description ?? 'Payment received',
        staff_id: user.id,
      },
    })

    const currentBalance = Number(customer.khata_balance) || 0
    await db.customer.update({
      where: { id: customerId },
      data: { khata_balance: currentBalance - parsed.data.amount },
    })

    await writeAuditLog({
      request: req, action: 'customer.payment', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'customer', resource_id: customerId,
      new_value: { amount: parsed.data.amount },
    })

    return jsonSuccess(transaction, 201)
  } catch (e) {
    return handleError(e)
  }
}
