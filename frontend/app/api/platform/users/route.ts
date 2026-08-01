import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin(req)
    const { searchParams } = new URL(req.url)
    const role = searchParams.get('role')
    const search = searchParams.get('search')

    const where: Record<string, unknown> = {}
    if (role) where.role = role
    if (search) where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
    ]

    const users = await db.user.findMany({
      where,
      select: {
        id: true, name: true, email: true, role: true, is_active: true,
        last_login_at: true, created_at: true, cafe_id: true,
        cafe: { select: { name: true } },
      },
      orderBy: { created_at: 'desc' },
    })

    return jsonSuccess(users.map(u => ({
      id: u.id, name: u.name, email: u.email, role: u.role,
      is_active: u.is_active, cafe_name: u.cafe?.name ?? null,
      last_login_at: u.last_login_at?.toISOString() ?? null,
      created_at: u.created_at.toISOString(),
    })))
  } catch (e) {
    return handleError(e)
  }
}
