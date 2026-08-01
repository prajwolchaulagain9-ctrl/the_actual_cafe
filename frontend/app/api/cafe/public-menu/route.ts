import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url)
    const slug = url.searchParams.get('slug')
    const cafeId = url.searchParams.get('cafe_id')
    const tableId = url.searchParams.get('table_id')

    let cafe
    let table = null

    if (tableId) {
      const t = await db.table.findUnique({ where: { id: tableId } })
      if (t) {
        table = { id: t.id, name: t.name, capacity: t.capacity, floor: t.floor, status: t.status }
        cafe = await db.cafe.findUnique({ where: { id: t.cafe_id } })
      }
    } else if (slug) {
      cafe = await db.cafe.findFirst({ where: { slug, is_active: true } })
    } else if (cafeId) {
      cafe = await db.cafe.findUnique({ where: { id: cafeId } })
    }
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)

    const [settings, categories, menuItems, reviews] = await Promise.all([
      db.cafeSettings.findUnique({
        where: { cafe_id: cafe.id },
        select: {
          logo_url: true, cafe_name: true, description: true, customer_theme: true,
          vat_percentage: true, enabled_locales: true, address: true, phone: true,
          image_url: true, pan_number: true,
        },
      }),
      db.category.findMany({
        where: { cafe_id: cafe.id },
        orderBy: { sort_order: 'asc' },
      }),
      db.menuItem.findMany({
        where: { cafe_id: cafe.id, is_available: true },
        orderBy: { name_en: 'asc' },
      }),
      db.review.aggregate({
        _avg: { rating: true },
        _count: true,
        where: { cafe_id: cafe.id, status: 'published' },
      }),
    ])

    return jsonSuccess({
      cafe: {
        id: cafe.id,
        name: cafe.name,
        description: settings?.description ?? null,
        address: settings?.address ?? null,
        phone: settings?.phone ?? null,
        image_url: settings?.image_url ?? null,
        logo_url: settings?.logo_url ?? null,
        vat_number: settings?.pan_number ?? null,
        customer_theme: settings?.customer_theme ?? null,
        plan_tier: cafe.plan_tier,
      },
      table,
      categories,
      items: menuItems,
      average_rating: reviews._avg.rating ?? null,
      review_count: reviews._count ?? 0,
      enabled_locales: (settings?.enabled_locales as string[] | null) ?? ['en'],
    })
  } catch (e) {
    return handleError(e)
  }
}
