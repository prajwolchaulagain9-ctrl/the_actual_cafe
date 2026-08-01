import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const cafe = await db.cafe.findFirst({
      where: { admin_login_token: token },
      select: { id: true, name: true, slug: true, is_active: true },
    })
    if (!cafe) return jsonError('NOT_FOUND', 'Invalid login link.', 404)
    if (!cafe.is_active) return jsonError('INACTIVE', 'This cafe is currently inactive.', 403)

    const settings = await db.cafeSettings.findUnique({
      where: { cafe_id: cafe.id },
      select: { logo_url: true },
    })

    return jsonSuccess({
      cafe_id: cafe.id,
      cafe_name: cafe.name,
      slug: cafe.slug,
      is_active: cafe.is_active,
      logo_url: settings?.logo_url ?? null,
    })
  } catch (e) {
    return handleError(e)
  }
}
