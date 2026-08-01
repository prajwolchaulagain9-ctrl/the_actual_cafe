import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { rateLimitByIp, rateLimitedResponse } from '@/lib/rate-limit'
import { writeAuditLog } from '@/lib/audit'

export async function GET(req: NextRequest, { params }: { params: Promise<{ qrToken: string }> }) {
  try {
    const { qrToken } = await params

    const { limited } = await rateLimitByIp(req, `qr:${qrToken}`, 60, 60)
    if (limited) return rateLimitedResponse()

    const table = await db.table.findFirst({ where: { qr_token: qrToken } })
    if (!table) return jsonError('NOT_FOUND', 'Invalid QR code.', 404)

    const cafe = await db.cafe.findUnique({
      where: { id: table.cafe_id },
      select: { id: true, name: true, slug: true, is_active: true, brand_id: true },
    })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)
    if (!cafe.is_active) return jsonError('INACTIVE', 'This cafe is currently inactive.', 403)

    const settings = await db.cafeSettings.findUnique({
      where: { cafe_id: cafe.id },
      select: {
        cafe_name: true, cafe_name_ne: true, logo_url: true,
        customer_theme: true, vat_percentage: true, enabled_locales: true,
      },
    })

    await db.qrScanEvent.create({
      data: { table_id: table.id, qr_token: qrToken, scanned_at: new Date() },
    }).catch(() => {})

    await writeAuditLog({
      request: req, action: 'qr.scan', status: 'success',
      resource_type: 'table', resource_id: table.id,
      new_value: { cafe_id: cafe.id, table_name: table.name },
    })

    const customerUrl = `/customer/tables/${table.id}/menu`

    return jsonSuccess({
      table: { id: table.id, name: table.name, capacity: table.capacity, floor: table.floor, status: table.status },
      cafe: { id: cafe.id, name: cafe.name, slug: cafe.slug },
      settings,
      customer_url: customerUrl,
      qr_token: qrToken,
    })
  } catch (e) {
    return handleError(e)
  }
}
