import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, resolveBranchId, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const CreateExpenseSchema = z.object({
  category: z.enum(['ingredients', 'utilities', 'rent', 'salaries', 'delivery', 'repairs', 'marketing', 'miscellaneous']),
  amount: z.number().positive(),
  description: z.string().optional(),
  vendor_name: z.string().optional(),
  payment_method: z.string().optional(),
  attachment_url: z.string().optional(),
  expense_date: z.string().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess({ expenses: [], total: 0, page: 1, limit: 20 })

    const { searchParams } = new URL(req.url)
    const category = searchParams.get('category')
    const page = parseInt(searchParams.get('page') ?? '1')
    const limit = parseInt(searchParams.get('limit') ?? '20')

    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (category) where.category = category

    const [expenses, total] = await Promise.all([
      db.expense.findMany({ where, orderBy: { expense_date: 'desc' }, skip: (page - 1) * limit, take: limit }),
      db.expense.count({ where }),
    ])
    return jsonSuccess({ expenses, total, page, limit })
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
    const parsed = CreateExpenseSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const expense = await db.expense.create({
      data: {
        ...parsed.data,
        cafe_id: cafeId,
        created_by: user.id,
        expense_date: parsed.data.expense_date ? new Date(parsed.data.expense_date) : new Date(),
      },
    })

    await writeAuditLog({
      request: req, action: 'expense.create', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'expense', resource_id: expense.id,
      new_value: { category: parsed.data.category, amount: parsed.data.amount },
    })

    return jsonSuccess(expense, 201)
  } catch (e) {
    return handleError(e)
  }
}
