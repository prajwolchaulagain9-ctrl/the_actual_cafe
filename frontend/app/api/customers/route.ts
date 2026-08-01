import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, resolveBranchId, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { z } from 'zod'

const CreateCustomerSchema = z.object({
  name: z.string().optional(),
  phone: z.string().max(10),
  email: z.string().email().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess([])

    const { searchParams } = new URL(req.url)
    const phone = searchParams.get('phone')

    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (phone) where.phone = { contains: phone }

    const customers = await db.customer.findMany({ where, orderBy: { created_at: 'desc' } })
    return jsonSuccess(customers)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'No cafe assigned.', 403)

    const body = await req.json()
    const parsed = CreateCustomerSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const customer = await db.customer.create({
      data: { ...parsed.data, cafe_id: cafeId },
    })
    return jsonSuccess(customer, 201)
  } catch (e) {
    return handleError(e)
  }
}
