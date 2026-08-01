import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin(req)

    const status = req.nextUrl.searchParams.get('request_status') as 'pending' | 'approved' | 'rejected' | null

    const requests = await db.cafeRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { created_at: 'desc' },
    })

    const result = requests.map((r) => ({
      id: r.id,
      cafe_name: r.cafe_name,
      owner_name: r.owner_name,
      owner_email: r.owner_email,
      owner_phone: r.owner_phone,
      whatsapp_number: r.whatsapp_number,
      location: r.location,
      notes: r.notes,
      table_count: r.table_count,
      requested_plan_tier: r.requested_plan_tier,
      status: r.status,
      admin_message: r.admin_message,
      reviewed_by: r.reviewed_by,
      reviewed_at: r.reviewed_at?.toISOString() ?? null,
      created_at: r.created_at.toISOString(),
    }))

    return jsonSuccess(result)
  } catch (e) {
    return handleError(e)
  }
}
