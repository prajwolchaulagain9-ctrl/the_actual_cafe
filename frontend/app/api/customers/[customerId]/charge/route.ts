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

    // Same credit limit the POS settle path enforces. Without it here, a manual
    // charge is a trivial bypass — and this is the route an owner uses to record
    // exactly the kind of ad-hoc debt a limit exists to cap.
    //
    // NULL means no limit configured; 0.00 means no credit allowed. Not the same.
    if (customer.khata_credit_limit !== null) {
      const limit = Number(customer.khata_credit_limit)
      const currentBalance = Number(customer.khata_balance) || 0
      const projected = currentBalance + parsed.data.amount
      if (projected > limit) {
        const available = Math.max(0, limit - currentBalance)
        return jsonError(
          'KHATA_LIMIT_EXCEEDED',
          `${customer.name ?? 'This customer'} would owe ${projected.toFixed(2)}, ` +
            `over their ${limit.toFixed(2)} khata limit. ` +
            `Available credit: ${available.toFixed(2)}.`,
          400,
        )
      }
    }

    const transaction = await db.khataTransaction.create({
      data: {
        customer_id: customerId,
        amount: parsed.data.amount,
        type: 'charge',
        description: parsed.data.description ?? 'Manual charge',
        staff_id: user.id,
      },
    })

    const currentBalance = Number(customer.khata_balance) || 0
    await db.customer.update({
      where: { id: customerId },
      data: { khata_balance: currentBalance + parsed.data.amount },
    })

    await writeAuditLog({
      request: req, action: 'customer.charge', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'customer', resource_id: customerId,
      new_value: { amount: parsed.data.amount },
    })

    return jsonSuccess(transaction, 201)
  } catch (e) {
    return handleError(e)
  }
}
