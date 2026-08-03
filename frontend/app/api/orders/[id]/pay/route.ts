import { NextRequest } from 'next/server'
import { requireUser, resolveBranchId, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { withBillNumber } from '@/lib/order-utils'
import { earnLoyaltyPoints } from '@/lib/loyalty-service'
import { emitToStaff, emitToTable, emitToCustomer } from '@/lib/socket-emit'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'
import { PaymentMethod } from '@prisma/client'

const Schema = z.object({
  payment_method: z.nativeEnum(PaymentMethod),
  amount_paid: z.number().optional(),
  tip: z.number().optional(),
  customer_phone: z.string().max(20).optional(),
  // Idempotency key from an offline-capable client. Replaying a queued
  // settlement must not double-charge khata or double-award loyalty points.
  client_payment_id: z.string().max(64).optional(),
  // Bill number minted offline by a billing station. It is already printed on
  // the customer's receipt, so it is authoritative and we do not re-mint.
  offline_bill_number: z.string().max(20).optional(),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireUser(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('FORBIDDEN', 'Access denied.', 403)

    const order = await db.order.findUnique({ where: { id }, include: { items: true } })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)
    if (order.cafe_id !== cafeId) return jsonError('FORBIDDEN', 'Access denied.', 403)

    const { client_payment_id: clientPaymentId, offline_bill_number: offlineBillNumber } = parsed.data

    // Idempotent replay: a queued offline settlement that already landed returns
    // the same result instead of charging khata or awarding loyalty a second time.
    if (clientPaymentId) {
      const replay = await db.order.findUnique({
        where: { client_payment_id: clientPaymentId },
        include: {
          items: { include: { menu_item: { select: { id: true, name_en: true, name_ne: true, image_url: true } } } },
          table: { select: { id: true, name: true } },
        },
      })
      if (replay) {
        return jsonSuccess({ ...replay, loyalty_points_earned: replay.loyalty_points_earned, idempotent_replay: true })
      }
    }

    if (order.payment_status === 'paid') {
      return jsonError('ALREADY_PAID', 'Order is already paid.', 400)
    }

    const grandTotal = Number(order.grand_total)
    const paidAt = order.billed_at ?? new Date()

    // Resolve the khata customer BEFORE marking the order paid. Validating
    // afterwards would leave the order settled and completed while returning an
    // error and recording no debt — the exact outcome this guard exists to stop.
    //
    // Matched by linked user account OR phone, mirroring the CRM block below.
    // Matching on customer_user_id alone silently dropped every khata charge
    // taken at the POS: a staff-created order sets waiter_id and carries the
    // customer only as a phone number (see app/api/orders/route.ts), so the
    // cafe extended credit and never recorded who owed for it.
    let khataCustomerId: string | null = null
    if (parsed.data.payment_method === 'khata') {
      const khataPhone = parsed.data.customer_phone ?? order.customer_phone
      const khataCustomer = (order.customer_user_id || khataPhone)
        ? await db.customer.findFirst({
            where: {
              cafe_id: order.cafe_id,
              OR: [
                ...(order.customer_user_id ? [{ user_id: order.customer_user_id }] : []),
                ...(khataPhone ? [{ phone: khataPhone }] : []),
              ],
            },
            select: { id: true, name: true, khata_balance: true, khata_credit_limit: true },
          })
        : null

      if (!khataCustomer) {
        // Refuse rather than hand over food on credit with no record of the debt.
        return jsonError(
          'KHATA_CUSTOMER_REQUIRED',
          'Select a customer before settling on khata.',
          400,
        )
      }

      // Credit limit. Checked HERE, before the order is marked paid, for the
      // same reason the customer lookup is: refusing after the write would leave
      // the order settled and completed while returning an error.
      //
      // NULL means no limit configured, which is not the same as a limit of
      // zero. Treating null as 0 would refuse every customer who has never had
      // a limit set — i.e. all of them until an owner does the work.
      if (khataCustomer.khata_credit_limit !== null) {
        const limit = Number(khataCustomer.khata_credit_limit)
        const currentBalance = Number(khataCustomer.khata_balance) || 0
        const projected = currentBalance + grandTotal
        if (projected > limit) {
          const available = Math.max(0, limit - currentBalance)
          return jsonError(
            'KHATA_LIMIT_EXCEEDED',
            `${khataCustomer.name ?? 'This customer'} would owe ${projected.toFixed(2)}, ` +
              `over their ${limit.toFixed(2)} khata limit. ` +
              `Available credit: ${available.toFixed(2)}. ` +
              `Take another payment method or collect on the existing balance first.`,
            400,
          )
        }
      }

      khataCustomerId = khataCustomer.id
    }

    const baseUpdate = {
      payment_method: parsed.data.payment_method,
      payment_status: 'paid' as const,
      status: 'completed' as const,
      billed_at: paidAt,
      ...(clientPaymentId ? { client_payment_id: clientPaymentId } : {}),
    }

    const includeShape = {
      items: { include: { menu_item: { select: { id: true, name_en: true, name_ne: true, image_url: true } } } },
      table: { select: { id: true, name: true } },
    }

    // Claim the bill number and mark the order paid in one write, so a
    // concurrent settlement loses on the unique index instead of silently
    // reusing the number. An offline-minted number is trusted as-is.
    let updated
    let billNumber: string
    if (order.bill_number) {
      billNumber = order.bill_number
      updated = await db.order.update({ where: { id }, data: baseUpdate, include: includeShape })
    } else if (offlineBillNumber) {
      billNumber = offlineBillNumber
      updated = await db.order.update({
        where: { id },
        data: { ...baseUpdate, bill_number: offlineBillNumber },
        include: includeShape,
      })
    } else {
      let claimed = ''
      updated = await withBillNumber(order.cafe_id, async (candidate) => {
        claimed = candidate
        return db.order.update({
          where: { id },
          data: { ...baseUpdate, bill_number: candidate },
          include: includeShape,
        })
      })
      billNumber = claimed
    }

    if (khataCustomerId) {
      await db.khataTransaction.create({
        data: {
          customer_id: khataCustomerId,
          type: 'charge',
          amount: grandTotal,
          description: `Order ${billNumber}`,
          staff_id: user.id,
        },
      })
      await db.customer.update({
        where: { id: khataCustomerId },
        data: { khata_balance: { increment: grandTotal } },
      })
    }

    if (order.table_id) {
      const otherActive = await db.order.count({
        where: { table_id: order.table_id, id: { not: id }, status: { notIn: ['completed', 'cancelled'] } },
      })
      if (otherActive === 0) {
        await db.table.update({ where: { id: order.table_id }, data: { status: 'available' } })
      }
    }

    let loyaltyEarned = 0
    if (order.customer_user_id) {
      loyaltyEarned = await earnLoyaltyPoints(order.customer_user_id, order.id, grandTotal)
      if (loyaltyEarned > 0) {
        await db.order.update({ where: { id }, data: { loyalty_points_earned: loyaltyEarned } })
      }
    }

    // Resolve the customer contact: explicit phone at payment time wins, then
    // the phone stored on the order, then the registered customer's profile.
    // Registered customers never type a phone at checkout, so without this
    // fallback their visits/spend never reach the owner-panel CRM.
    let phone = parsed.data.customer_phone ?? order.customer_phone
    let customerName: string | null = null
    if (order.customer_user_id) {
      const customerUser = await db.user.findUnique({
        where: { id: order.customer_user_id },
        select: { phone: true, name: true },
      })
      phone = phone ?? customerUser?.phone ?? null
      customerName = customerUser?.name ?? null
    }

    if ((phone || order.customer_user_id) && order.cafe_id) {
      // Match an existing row for this cafe by phone OR by linked user account.
      const existing = await db.customer.findFirst({
        where: {
          cafe_id: order.cafe_id,
          OR: [
            ...(phone ? [{ phone }] : []),
            ...(order.customer_user_id ? [{ user_id: order.customer_user_id }] : []),
          ],
        },
      })
      if (existing) {
        await db.customer.update({
          where: { id: existing.id },
          data: {
            total_visits: { increment: 1 },
            total_spent: { increment: grandTotal },
            // Backfill identity fields we just learned, without overwriting
            // anything a staff member set manually.
            ...(customerName && !existing.name ? { name: customerName } : {}),
            ...(order.customer_user_id && !existing.user_id ? { user_id: order.customer_user_id } : {}),
          },
        })
      } else if (phone) {
        await db.customer.create({
          data: {
            cafe_id: order.cafe_id,
            phone,
            name: customerName,
            user_id: order.customer_user_id ?? undefined,
            total_visits: 1,
            total_spent: grandTotal,
          },
        }).catch(() => {})
      }
    }

    emitToStaff(order.cafe_id, 'order:paid', { id: updated.id, bill_number: billNumber, payment_method: parsed.data.payment_method })
    if (order.table_id) emitToTable(order.table_id, 'order:paid', { id: updated.id })
    if (order.customer_user_id) emitToCustomer(order.customer_user_id, 'order:paid', { id: updated.id, loyalty_earned: loyaltyEarned })

    await writeAuditLog({
      request: req, action: 'order.payment', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'order', resource_id: id,
      new_value: { payment_method: parsed.data.payment_method, grand_total: grandTotal, bill_number: billNumber },
    })

    return jsonSuccess({ ...updated, loyalty_points_earned: loyaltyEarned })
  } catch (e) {
    return handleError(e)
  }
}
