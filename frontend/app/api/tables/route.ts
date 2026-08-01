import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, jsonError, jsonSuccess, handleError, resolveBranchId } from '@/lib/api-utils'
import { writeAuditLog } from '@/lib/audit'
import { emitToStaff } from '@/lib/socket-emit'
import { z } from 'zod'
import crypto from 'crypto'

const CreateTableSchema = z.object({
  name: z.string().max(100),
  capacity: z.number().int().positive(),
  floor: z.string().max(50).optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    const tables = await db.table.findMany({
      where: { cafe_id: cafeId! },
      include: { assigned_staff: { select: { id: true, name: true } } },
      orderBy: { name: 'asc' },
    })
    return jsonSuccess(tables)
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
    const parsed = CreateTableSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const cafe = await db.cafe.findUnique({ where: { id: cafeId } })
    if (cafe?.max_tables) {
      const currentCount = await db.table.count({ where: { cafe_id: cafeId } })
      if (currentCount >= cafe.max_tables) {
        return jsonError('LIMIT_REACHED', `Maximum ${cafe.max_tables} tables allowed.`, 403)
      }
    }

    const qr_token = crypto.randomBytes(16).toString('hex')
    const table = await db.table.create({
      data: { ...parsed.data, cafe_id: cafeId, qr_token },
    })

    emitToStaff(cafeId, 'table:created', table)

    await writeAuditLog({
      request: req, action: 'table.create', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'table', resource_id: table.id,
      new_value: { name: table.name },
    })

    return jsonSuccess(table, 201)
  } catch (e) {
    return handleError(e)
  }
}
