import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({
  max_tables: z.number().int().nullable().optional(),
  max_branches: z.number().int().nullable().optional(),
  allow_translation: z.boolean().optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const admin = await requirePlatformAdmin(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const cafe = await db.cafe.findUnique({ where: { id }, include: { brand: true } })
    if (!cafe) return jsonError('NOT_FOUND', 'Cafe not found.', 404)

    const cafeData: Record<string, unknown> = {}
    if (parsed.data.max_tables !== undefined) cafeData.max_tables = parsed.data.max_tables
    if (parsed.data.allow_translation !== undefined) cafeData.allow_translation = parsed.data.allow_translation
    if (Object.keys(cafeData).length) await db.cafe.update({ where: { id }, data: cafeData })

    if (parsed.data.max_branches !== undefined) {
      await db.cafeBrand.update({ where: { id: cafe.brand_id }, data: { max_branches: parsed.data.max_branches } })
    }

    await writeAuditLog({
      request: req, action: 'platform.cafe_limits', status: 'success',
      actor_id: admin.id, actor_role: admin.role,
      resource_type: 'cafe', resource_id: id,
      new_value: parsed.data,
    })

    const updated = await db.cafe.findUnique({ where: { id } })
    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
