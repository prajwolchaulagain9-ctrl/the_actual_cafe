import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin(req)

    const cafes = await db.cafe.findMany({
      include: {
        brand: {
          select: {
            id: true,
            name: true,
            owner_user_id: true,
            max_branches: true,
            owner_user: { select: { name: true, email: true } },
          },
        },
        _count: {
          select: {
            users: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    })

    // Fetch table counts per cafe
    const tableCounts = await db.table.groupBy({
      by: ['cafe_id'],
      _count: { id: true },
    })
    const tableCountMap = Object.fromEntries(
      tableCounts.map((t) => [t.cafe_id, t._count.id])
    )

    // Compute branch counts per brand
    const branchCounts = await db.cafe.groupBy({
      by: ['brand_id'],
      _count: { id: true },
    })
    const branchCountMap = Object.fromEntries(
      branchCounts.map((b) => [b.brand_id, b._count.id])
    )

    const result = cafes.map((cafe) => {
      const expiresAt = cafe.plan_expires_at
      let daysRemaining: number | null = null
      if (expiresAt) {
        daysRemaining = Math.ceil((expiresAt.getTime() - Date.now()) / 86400000)
      }

      return {
        id: cafe.id,
        name: cafe.name,
        slug: cafe.slug,
        is_active: cafe.is_active,
        admin_login_token: cafe.admin_login_token,
        owner_email: cafe.brand.owner_user?.email ?? null,
        owner_name: cafe.brand.owner_user?.name ?? null,
        user_count: cafe._count.users,
        table_count: tableCountMap[cafe.id] ?? 0,
        branch_count: branchCountMap[cafe.brand_id] ?? 1,
        plan_tier: cafe.plan_tier,
        plan_expires_at: cafe.plan_expires_at?.toISOString() ?? null,
        days_remaining: daysRemaining,
        max_tables: cafe.max_tables,
        max_branches: cafe.brand.max_branches,
        allow_translation: cafe.allow_translation,
        created_at: cafe.created_at.toISOString(),
      }
    })

    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}
