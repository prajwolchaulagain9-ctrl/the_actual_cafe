import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, getOptionalUser, jsonError, jsonSuccess, handleError, resolveBranchId } from '@/lib/api-utils'
import { getEffectivePrice, roundMoney, isStaff } from '@/lib/order-utils'
import { emitToStaff, emitToTable } from '@/lib/socket-emit'
import { sendPushToRoleInCafe } from '@/lib/push'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const CreateOrderSchema = z.object({
  table_id: z.string().optional(),
  order_type: z.enum(['dine_in', 'takeaway']),
  items: z.array(z.object({
    menu_item_id: z.string(),
    quantity: z.number().int().min(1).max(99),
    special_instructions: z.string().max(200).optional(),
  })).min(1),
  notes: z.string().max(500).optional(),
  kitchen_notes: z.string().max(500).optional(),
  customer_phone: z.string().max(20).optional(),
  customer_name: z.string().max(100).optional(),
  guest_session_id: z.string().optional(),
  discount_code: z.string().optional(),
  loyalty_points_to_redeem: z.number().int().min(0).optional(),
  // Idempotency key from an offline-capable client. Retrying a queued order
  // over a flaky connection must not create a second order.
  client_order_id: z.string().max(64).optional(),
})

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const cafeId = await resolveBranchId(req, user)
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const tableId = searchParams.get('table_id')
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1'))
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') ?? '20')))

    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (status) where.status = status
    if (tableId) where.table_id = tableId

    const [orders, total] = await Promise.all([
      db.order.findMany({
        where,
        include: {
          items: { include: { menu_item: { select: { id: true, name_en: true, name_ne: true, image_url: true } } } },
          table: { select: { id: true, name: true } },
          waiter: { select: { id: true, name: true } },
          customer_user: { select: { id: true, name: true, phone: true } },
        },
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.order.count({ where }),
    ])

    return jsonSuccess({ orders, total, page, limit })
  } catch (e) {
    return handleError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getOptionalUser(req)
    const body = await req.json()
    const parsed = CreateOrderSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const { table_id, order_type, items, notes, kitchen_notes, customer_phone, customer_name, guest_session_id, discount_code, client_order_id } = parsed.data

    // Idempotent replay: a queued offline order that already landed returns the
    // original instead of creating a duplicate. Checked before any side effect
    // (discount uses_count, KOT, table status) so a retry cannot double-apply.
    if (client_order_id) {
      const replay = await db.order.findUnique({
        where: { client_order_id },
        include: { items: { include: { menu_item: true } }, table: true },
      })
      if (replay) return jsonSuccess(replay, 200)
    }

    let cafeId: string | null = null
    let waiterId: string | null = null
    let customerUserId: string | null = null

    if (user && isStaff(user.role)) {
      cafeId = user.cafe_id
      waiterId = user.id
    } else if (user) {
      customerUserId = user.id
    }

    if (table_id) {
      const table = await db.table.findUnique({ where: { id: table_id } })
      if (!table) return jsonError('NOT_FOUND', 'Table not found.', 404)
      cafeId = cafeId ?? table.cafe_id

      if (!waiterId && table.assigned_staff_id) {
        waiterId = table.assigned_staff_id
      }
    }

    if (!cafeId) return jsonError('BAD_REQUEST', 'Cannot determine cafe. Provide table_id or authenticate as staff.', 400)

    const menuItems = await db.menuItem.findMany({
      where: { id: { in: items.map(i => i.menu_item_id) }, cafe_id: cafeId },
    })

    if (menuItems.length !== items.length) {
      return jsonError('NOT_FOUND', 'One or more menu items not found in this cafe.', 404)
    }

    const unavailable = menuItems.filter(m => !m.is_available)
    if (unavailable.length > 0) {
      return jsonError('ITEM_UNAVAILABLE', `Unavailable: ${unavailable.map(m => m.name_en).join(', ')}`, 400)
    }

    const itemMap = Object.fromEntries(menuItems.map(m => [m.id, m]))
    let subtotal = 0
    const orderItems = items.map(i => {
      const mi = itemMap[i.menu_item_id]
      const unit_price = roundMoney(getEffectivePrice(mi))
      const item_subtotal = roundMoney(unit_price * i.quantity)
      subtotal += item_subtotal
      return {
        menu_item_id: i.menu_item_id,
        quantity: i.quantity,
        unit_price,
        subtotal: item_subtotal,
        special_instructions: i.special_instructions,
      }
    })
    subtotal = roundMoney(subtotal)

    let discountAmount = 0
    let discountId: string | null = null
    if (discount_code) {
      const discount = await db.discount.findFirst({
        where: { code: discount_code, is_active: true },
      })
      if (discount) {
        const now = new Date()
        const validDate = (!discount.valid_from || discount.valid_from <= now) && (!discount.valid_to || discount.valid_to >= now)
        const validMin = !discount.min_order || subtotal >= Number(discount.min_order)
        const validUses = !discount.max_uses || discount.uses_count < discount.max_uses
        if (validDate && validMin && validUses) {
          discountId = discount.id
          if (discount.type === 'percentage') {
            discountAmount = roundMoney(subtotal * Number(discount.value) / 100)
          } else {
            discountAmount = Math.min(Number(discount.value), subtotal)
          }
          await db.discount.update({ where: { id: discount.id }, data: { uses_count: { increment: 1 } } })
        }
      }
    }

    const settings = await db.cafeSettings.findUnique({ where: { cafe_id: cafeId } })
    const vatPercent = settings ? Number(settings.vat_percentage) : 13
    const afterDiscount = roundMoney(subtotal - discountAmount)
    const vatAmount = roundMoney(afterDiscount * vatPercent / (100 + vatPercent))
    const grandTotal = afterDiscount

    let order
    try {
      order = await db.order.create({
        data: {
          cafe_id: cafeId,
          client_order_id: client_order_id ?? null,
          table_id: table_id ?? null,
          waiter_id: waiterId,
          customer_user_id: customerUserId,
          guest_session_id: !customerUserId ? (guest_session_id ?? null) : null,
          customer_phone: customer_phone ?? null,
          order_type,
          subtotal,
          discount_amount: discountAmount,
          discount_code: discountId ? discount_code : null,
          vat_amount: vatAmount,
          grand_total: grandTotal,
          notes: customer_name ? [notes, `Customer: ${customer_name}`].filter(Boolean).join('\n') : notes,
          kitchen_notes,
          items: { create: orderItems },
        },
        include: { items: { include: { menu_item: true } }, table: true },
      })
    } catch (e) {
      // Two retries of the same queued order can both clear the pre-check and
      // reach this create. The unique index arbitrates; the loser returns the
      // winner's order rather than a 500.
      if (client_order_id && (e as { code?: string })?.code === 'P2002') {
        const winner = await db.order.findUnique({
          where: { client_order_id },
          include: { items: { include: { menu_item: true } }, table: true },
        })
        if (winner) return jsonSuccess(winner, 200)
      }
      throw e
    }

    await db.kot.create({ data: { order_id: order.id, cafe_id: cafeId } })

    if (table_id && order_type === 'dine_in') {
      await db.table.update({ where: { id: table_id }, data: { status: 'occupied' } })
    }

    emitToStaff(cafeId, 'order:new', order)
    if (table_id) emitToTable(table_id, 'order:new', { id: order.id, status: order.status })

    // OS-level push for floor staff — fire-and-forget, must never fail the request.
    const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0)
    const orderLabel = `${order.table?.name ?? 'Takeaway'} — ${itemCount} item${itemCount === 1 ? '' : 's'}`
    if (!user || !isStaff(user.role)) sendPushToRoleInCafe(cafeId, ['waiter', 'staff'], {
      title: 'New order',
      body: orderLabel,
      url: '/staff/orders',
      tag: `order:${order.id}`,
      channel: 'new_order',
      eventType: 'order:new',
    }).catch(() => undefined)
    sendPushToRoleInCafe(cafeId, ['kitchen_staff'], {
      title: 'New KOT',
      body: orderLabel,
      url: '/staff/kitchen',
      tag: `order:${order.id}`,
      channel: 'new_order',
      eventType: 'order:new',
    }).catch(() => undefined)

    await writeAuditLog({
      request: req, action: 'order.create', status: 'success',
      actor_id: user?.id ?? guest_session_id ?? null,
      actor_role: user?.role ?? 'guest',
      resource_type: 'order', resource_id: order.id,
      new_value: { order_type, items_count: items.length, grand_total: grandTotal },
    })

    return jsonSuccess(order, 201)
  } catch (e) {
    return handleError(e)
  }
}
