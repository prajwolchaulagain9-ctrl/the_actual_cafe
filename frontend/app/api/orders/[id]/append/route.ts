import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { getEffectivePrice, roundMoney } from '@/lib/order-utils'
import { emitToStaff } from '@/lib/socket-emit'
import { z } from 'zod'

const Schema = z.object({ items: z.array(z.object({ menu_item_id: z.string(), quantity: z.number().int().min(1).max(99), special_instructions: z.string().max(200).optional() })).min(1), kitchen_notes: z.string().max(500).optional() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireStaff(req); const { id } = await params; const parsed = Schema.safeParse(await req.json())
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)
    const order = await db.order.findFirst({ where: { id, cafe_id: user.cafe_id! } })
    if (!order || ['cancelled','completed','billed'].includes(order.status)) return jsonError('CANNOT_APPEND', 'This order cannot accept another kitchen ticket.', 400)
    const menu = await db.menuItem.findMany({ where: { id: { in: parsed.data.items.map(i => i.menu_item_id) }, cafe_id: user.cafe_id!, is_available: true } })
    if (menu.length !== parsed.data.items.length) return jsonError('ITEM_UNAVAILABLE', 'One or more items are unavailable.', 400)
    const byId = Object.fromEntries(menu.map(item => [item.id, item])); let added = 0
    const rows = parsed.data.items.map(item => { const unit = roundMoney(getEffectivePrice(byId[item.menu_item_id])); const subtotal = roundMoney(unit * item.quantity); added += subtotal; return { order_id: id, menu_item_id: item.menu_item_id, quantity: item.quantity, unit_price: unit, subtotal, special_instructions: item.special_instructions } })
    const updated = await db.$transaction(async tx => {
      await tx.orderItem.createMany({ data: rows }); await tx.kot.create({ data: { cafe_id: user.cafe_id!, order_id: id } })
      return tx.order.update({ where: { id }, data: { subtotal: { increment: added }, grand_total: { increment: added }, ...(parsed.data.kitchen_notes ? { kitchen_notes: parsed.data.kitchen_notes } : {}) }, include: { items: { include: { menu_item: true } }, table: true, kots: true } })
    })
    emitToStaff(user.cafe_id!, 'order:appended', updated); return jsonSuccess(updated, 201)
  } catch (e) { return handleError(e) }
}
