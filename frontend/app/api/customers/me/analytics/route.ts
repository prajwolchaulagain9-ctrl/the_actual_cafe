import { NextRequest } from 'next/server'
import { requireCustomer, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCustomer(req)
    const { searchParams } = new URL(req.url)
    const tableId = searchParams.get('table_id')

    let cafeId: string | null = null
    if (tableId) {
      const table = await db.table.findUnique({ where: { id: tableId }, select: { cafe_id: true } })
      if (!table) return jsonSuccess({})
      cafeId = table.cafe_id
    }

    const empty = () => ({
      cafe_id: null,
      current_streak: 0,
      longest_streak: 0,
      total_check_ins: 0,
      total_orders: 0,
      total_spend: 0,
      average_order_value: 0,
      highest_order_value: 0,
      lowest_order_value: 0,
      last_order_at: null,
      chart: [],
      top_items: [],
    })

    if (!cafeId) return jsonSuccess(empty())

    const PAID = { status: 'completed' as const, payment_status: 'paid' as const }

    const orders = await db.order.findMany({
      where: { customer_user_id: user.id, cafe_id: cafeId, ...PAID },
      select: { id: true, grand_total: true, created_at: true },
      orderBy: { created_at: 'desc' },
    })

    const totalOrders = orders.length
    if (totalOrders === 0) return jsonSuccess(empty())

    const totals = orders.reduce(
      (acc, o) => {
        const gt = Number(o.grand_total)
        acc.total_spend += gt
        acc.highest = Math.max(acc.highest, gt)
        acc.lowest = Math.min(acc.lowest, gt)
        acc.last = Math.max(acc.last, o.created_at.getTime())
        return acc
      },
      { total_spend: 0, highest: 0, lowest: Infinity, last: 0 },
    )

    const sixWeeksAgo = new Date(Date.now() - 42 * 86400000)
    const recentOrders = orders.filter((o) => o.created_at >= sixWeeksAgo)

    const weekMap: Record<string, { label: string; orders: number; spend: number }> = {}
    for (const o of recentOrders) {
      const d = new Date(o.created_at)
      const day = d.getDay()
      const diff = d.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(d.getFullYear(), d.getMonth(), diff)
      const key = monday.toISOString().slice(0, 10)
      if (!weekMap[key]) {
        weekMap[key] = {
          label: monday.toLocaleDateString('en', { month: 'short', day: 'numeric' }),
          orders: 0,
          spend: 0,
        }
      }
      weekMap[key].orders++
      weekMap[key].spend += Number(o.grand_total)
    }
    const chart = Object.values(weekMap).sort((a, b) => a.label.localeCompare(b.label))

    const topItemRows = await db.orderItem.groupBy({
      by: ['menu_item_id'],
      where: { order: { customer_user_id: user.id, cafe_id: cafeId, ...PAID } },
      _sum: { quantity: true, subtotal: true },
      orderBy: { _sum: { quantity: 'desc' as const } },
      take: 5,
    })

    const itemNames = topItemRows.length > 0
      ? await db.menuItem.findMany({
          where: { id: { in: topItemRows.map((r) => r.menu_item_id) } },
          select: { id: true, name_en: true },
        })
      : []

    const nameMap = Object.fromEntries(itemNames.map((n) => [n.id, n.name_en]))
    const top_items = topItemRows
      .map((r) => ({
        menu_item_id: r.menu_item_id,
        name_en: nameMap[r.menu_item_id] ?? r.menu_item_id,
        quantity: r._sum.quantity ?? 0,
        spend: Number(r._sum.subtotal ?? 0),
      }))
      .sort((a, b) => b.quantity - a.quantity || Number(b.spend) - Number(a.spend))

    const tableIds = (
      await db.table.findMany({ where: { cafe_id: cafeId }, select: { id: true } })
    ).map((t) => t.id)

    let currentStreak = 0
    let longestStreak = 0
    let totalCheckIns = 0
    if (tableIds.length > 0) {
      const scanRows = await db.qrScanEvent.findMany({
        where: { customer_user_id: user.id, table_id: { in: tableIds } },
        select: { scanned_at: true },
      })
      // Array.from rather than spreading the Set: this project's tsconfig sets
      // no explicit `target`, so downlevel iteration of a Set fails to compile.
      const scanDays = Array.from(
        new Set(scanRows.map((r) => r.scanned_at.toISOString().slice(0, 10))),
      ).sort()
      totalCheckIns = scanDays.length
      if (scanDays.length > 0) {
        longestStreak = 1
        let run = 1
        for (let i = 1; i < scanDays.length; i++) {
          const prev = new Date(scanDays[i - 1])
          const curr = new Date(scanDays[i])
          if ((curr.getTime() - prev.getTime()) / 86400000 === 1) {
            run++
          } else {
            longestStreak = Math.max(longestStreak, run)
            run = 1
          }
        }
        longestStreak = Math.max(longestStreak, run)

        const todayStr = new Date().toISOString().slice(0, 10)
        const diffToday =
          (new Date(todayStr).getTime() - new Date(scanDays[scanDays.length - 1]).getTime()) / 86400000
        if (diffToday > 1) {
          currentStreak = 0
        } else {
          currentStreak = 1
          for (let i = scanDays.length - 1; i > 0; i--) {
            const prev = new Date(scanDays[i - 1])
            const curr = new Date(scanDays[i])
            if ((curr.getTime() - prev.getTime()) / 86400000 === 1) {
              currentStreak++
            } else {
              break
            }
          }
        }
      }
    }

    return jsonSuccess({
      cafe_id: cafeId,
      current_streak: currentStreak,
      longest_streak: longestStreak,
      total_check_ins: totalCheckIns,
      total_orders: totalOrders,
      total_spend: totals.total_spend,
      average_order_value: totalOrders > 0 ? Math.round((totals.total_spend / totalOrders) * 100) / 100 : 0,
      highest_order_value: totals.highest,
      lowest_order_value: totalOrders > 0 ? totals.lowest : 0,
      last_order_at: orders[0].created_at.toISOString(),
      chart,
      top_items,
    })
  } catch (e) {
    return handleError(e)
  }
}
