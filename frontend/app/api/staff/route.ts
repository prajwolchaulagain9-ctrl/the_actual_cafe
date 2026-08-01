import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireCafeManager, jsonError, jsonSuccess, handleError, resolveBranchId } from '@/lib/api-utils'
import { hashPassword } from '@/lib/auth'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const CreateStaffSchema = z.object({
  name: z.string().max(100),
  email: z.string().email().optional(),
  password: z.string().min(8),
  role: z.enum(['admin', 'staff', 'waiter', 'kitchen_staff', 'cashier', 'branch_admin']),
  phone: z.string().max(10).optional(),
})

async function generateStaffId(cafeId: string): Promise<string> {
  const existing = await db.user.findMany({
    where: { cafe_id: cafeId, staff_id: { not: null } },
    select: { staff_id: true },
    orderBy: { staff_id: 'desc' },
  })
  let maxNum = 0
  for (const s of existing) {
    const match = s.staff_id?.match(/^S(\d+)$/)
    if (match) maxNum = Math.max(maxNum, parseInt(match[1]))
  }
  return `S${String(maxNum + 1).padStart(3, '0')}`
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireCafeManager(req)
    const cafeId = await resolveBranchId(req, user)
    const staff = await db.user.findMany({
      where: { cafe_id: cafeId!, role: { not: 'customer' } },
      select: {
        id: true, name: true, email: true, role: true, phone: true,
        is_active: true, staff_id: true, created_at: true, last_login_at: true,
        can_view_analytics: true, failed_login_attempts: true, locked_until: true,
      },
      orderBy: { created_at: 'asc' },
    })
    return jsonSuccess(staff)
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireCafeManager(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'No cafe assigned.', 403)

    const body = await req.json()
    const parsed = CreateStaffSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const staffId = await generateStaffId(cafeId)
    const email = parsed.data.email ?? `${staffId.toLowerCase()}@${cafeId.slice(0, 8)}.internal`

    const existingEmail = await db.user.findFirst({ where: { email: email.toLowerCase() } })
    if (existingEmail) return jsonError('CONFLICT', 'Email already in use.', 409)

    const password_hash = await hashPassword(parsed.data.password)

    const staff = await db.user.create({
      data: {
        name: parsed.data.name,
        email: email.toLowerCase(),
        password_hash,
        role: parsed.data.role,
        phone: parsed.data.phone,
        cafe_id: cafeId,
        staff_id: staffId,
        force_password_change: true,
      },
      select: {
        id: true, name: true, email: true, role: true, phone: true,
        is_active: true, staff_id: true, created_at: true,
      },
    })

    await writeAuditLog({
      request: req, action: 'staff.create', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: staff.id,
      new_value: { name: staff.name, role: staff.role, staff_id: staffId },
    })

    return jsonSuccess(staff, 201)
  } catch (e) {
    return handleError(e)
  }
}
