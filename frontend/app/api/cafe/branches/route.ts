import { NextRequest } from 'next/server'
import { requireUser, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { daysRemaining } from '@/lib/plan-utils'
import crypto from 'crypto'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('NOT_FOUND', 'No cafe associated.', 404)

    const cafe = await db.cafe.findUnique({ where: { id: user.cafe_id } })
    if (!cafe || !cafe.brand_id) return jsonError('NOT_FOUND', 'No brand found.', 404)

    const brand = await db.cafeBrand.findUnique({
      where: { id: cafe.brand_id },
      include: {
        cafes: {
          include: { settings: { select: { address: true, phone: true, email: true } } },
          orderBy: { created_at: 'asc' },
        },
      },
    })
    if (!brand) return jsonError('NOT_FOUND', 'Brand not found.', 404)

    const branches = brand.cafes.map(c => ({
      id: c.id,
      brand_id: c.brand_id,
      name: c.name,
      slug: c.slug,
      admin_login_token: c.admin_login_token,
      is_active: c.is_active,
      plan_tier: c.plan_tier ?? 'trial',
      plan_expires_at: c.plan_expires_at?.toISOString() ?? null,
      days_remaining: daysRemaining(c.plan_expires_at),
      address: c.settings?.address ?? null,
      phone: c.settings?.phone ?? null,
      email: c.settings?.email ?? null,
      max_tables: c.max_tables,
      created_at: c.created_at.toISOString(),
    }))

    return jsonSuccess({
      brand: {
        id: brand.id,
        name: brand.name,
        slug: brand.slug,
        owner_user_id: brand.owner_user_id,
        branches,
        branch_count: branches.length,
        max_branches: brand.max_branches,
      },
      active_branch_id: user.cafe_id,
    })
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)
    if (!user.cafe_id) return jsonError('FORBIDDEN', 'No cafe associated.', 403)

    const cafe = await db.cafe.findUnique({ where: { id: user.cafe_id }, include: { brand: true } })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)
    if (!cafe.brand_id) return jsonError('FORBIDDEN', 'No brand found.', 403)

    const body = await req.json()
    const { name } = body
    if (!name) return jsonError('VALIDATION_ERROR', 'Branch name is required.', 422)

    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)}-${Date.now().toString(36)}`

    const branch = await db.cafe.create({
      data: {
        brand_id: cafe.brand_id,
        name,
        slug,
        waiter_access_code: `cafe-${crypto.randomBytes(5).toString('hex')}`,
        admin_login_token: crypto.randomBytes(32).toString('hex'),
        plan_tier: cafe.plan_tier,
        plan_expires_at: cafe.plan_expires_at,
      },
    })

    return jsonSuccess(branch, 201)
  } catch (e) {
    return handleError(e)
  }
}
