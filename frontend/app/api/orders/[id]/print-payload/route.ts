import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, resolveBranchId, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { buildReceiptDocument } from '@/lib/receipt'

/**
 * Canonical receipt payload for an order.
 *
 * Consumed by the web app, the Flutter desktop billing station (rendered as
 * ESC/POS bytes) and the mobile waiter app. Every client prints the same
 * numbers because the tax breakdown is computed here, once.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'Access denied.', 403)

    const order = await db.order.findUnique({
      where: { id },
      include: {
        items: {
          include: { menu_item: { select: { name_en: true, name_ne: true } } },
          orderBy: { created_at: 'asc' },
        },
        table: { select: { name: true } },
        waiter: { select: { name: true } },
        customer_user: { select: { name: true } },
      },
    })

    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)
    // platform_admin may inspect any cafe; everyone else is pinned to theirs.
    if (order.cafe_id !== cafeId && user.role !== 'platform_admin') {
      return jsonError('FORBIDDEN', 'Access denied.', 403)
    }

    const [settings, cafe] = await Promise.all([
      db.cafeSettings.findUnique({ where: { cafe_id: order.cafe_id } }),
      db.cafe.findUnique({ where: { id: order.cafe_id }, select: { name: true } }),
    ])

    return jsonSuccess(buildReceiptDocument(order, settings, cafe?.name ?? 'Cafe'))
  } catch (e) {
    return handleError(e)
  }
}
