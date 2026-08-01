import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    await requirePlatformAdmin(req)
    const cafe = await db.cafe.findUnique({
      where: { id },
      include: {
        brand: { select: { id: true, name: true, owner_user_id: true, max_branches: true, owner_user: { select: { name: true, email: true } } } },
        _count: { select: { users: true } },
      },
    })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)

    const tableCount = await db.table.count({ where: { cafe_id: cafe.id } })
    const branches = await db.cafe.findMany({
      where: { brand_id: cafe.brand_id },
      select: { id: true, name: true, slug: true, is_active: true, created_at: true, max_tables: true },
    })

    const branchTableCounts = await db.table.groupBy({ by: ['cafe_id'], _count: { id: true }, where: { cafe_id: { in: branches.map(b => b.id) } } })
    const tcMap = Object.fromEntries(branchTableCounts.map(t => [t.cafe_id, t._count.id]))

    const daysRemaining = cafe.plan_expires_at ? Math.ceil((cafe.plan_expires_at.getTime() - Date.now()) / 86400000) : null

    return jsonSuccess({
      id: cafe.id, name: cafe.name, slug: cafe.slug, is_active: cafe.is_active,
      admin_login_token: cafe.admin_login_token,
      owner_email: cafe.brand.owner_user?.email ?? null,
      owner_name: cafe.brand.owner_user?.name ?? null,
      user_count: cafe._count.users, table_count: tableCount, branch_count: branches.length,
      plan_tier: cafe.plan_tier, plan_expires_at: cafe.plan_expires_at?.toISOString() ?? null,
      days_remaining: daysRemaining, max_tables: cafe.max_tables,
      max_branches: cafe.brand.max_branches, allow_translation: cafe.allow_translation,
      created_at: cafe.created_at.toISOString(),
      branches: branches.map(b => ({
        id: b.id, name: b.name, slug: b.slug, is_active: b.is_active,
        table_count: tcMap[b.id] ?? 0, max_tables: b.max_tables,
        created_at: b.created_at.toISOString(),
      })),
    })
  } catch (e) {
    return handleError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const admin = await requirePlatformAdmin(req)
    const cafe = await db.cafe.findUnique({ where: { id } })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)

    await db.$transaction([
      db.orderItem.deleteMany({ where: { order: { cafe_id: id } } }),
      db.kot.deleteMany({ where: { cafe_id: id } }),
      db.notification.deleteMany({ where: { order: { cafe_id: id } } }),
      db.order.deleteMany({ where: { cafe_id: id } }),
      db.menuItem.deleteMany({ where: { cafe_id: id } }),
      db.category.deleteMany({ where: { cafe_id: id } }),
      db.table.deleteMany({ where: { cafe_id: id } }),
      db.customer.deleteMany({ where: { cafe_id: id } }),
      db.inventory.deleteMany({ where: { cafe_id: id } }),
      db.expense.deleteMany({ where: { cafe_id: id } }),
      db.discount.deleteMany({ where: { cafe_id: id } }),
      db.user.deleteMany({ where: { cafe_id: id } }),
      db.cafeSettings.deleteMany({ where: { cafe_id: id } }),
      db.cafe.delete({ where: { id } }),
    ])

    await writeAuditLog({
      request: req, action: 'platform.cafe_delete', status: 'success',
      actor_id: admin.id, actor_role: admin.role,
      resource_type: 'cafe', resource_id: id,
      old_value: { name: cafe.name, slug: cafe.slug },
    })

    return jsonSuccess({ message: 'Cafe deleted.' })
  } catch (e) {
    return handleError(e)
  }
}
