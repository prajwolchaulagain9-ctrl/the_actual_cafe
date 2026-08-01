import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'
import { z } from 'zod'

const Schema = z.object({
  is_todays_special: z.boolean().optional(),
  special_note: z.string().max(200).optional(),
  special_event_name: z.string().max(100).optional(),
  special_discount_type: z.enum(['percentage', 'flat']).optional(),
  special_discount_value: z.number().min(0).optional(),
  special_starts_at: z.string().optional(),
  special_ends_at: z.string().optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const item = await db.menuItem.findUnique({ where: { id } })
    if (!item || item.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Menu item not found.', 404)

    if (parsed.data.special_discount_type === 'percentage' && parsed.data.special_discount_value !== undefined) {
      if (parsed.data.special_discount_value > 100) {
        return jsonError('VALIDATION_ERROR', 'Percentage discount cannot exceed 100%.', 400)
      }
    }

    const data: Record<string, unknown> = {}
    if (parsed.data.is_todays_special !== undefined) data.is_todays_special = parsed.data.is_todays_special
    if (parsed.data.special_note !== undefined) data.special_note = parsed.data.special_note
    if (parsed.data.special_event_name !== undefined) data.special_event_name = parsed.data.special_event_name
    if (parsed.data.special_discount_type !== undefined) data.special_discount_type = parsed.data.special_discount_type
    if (parsed.data.special_discount_value !== undefined) data.special_discount_value = parsed.data.special_discount_value
    if (parsed.data.special_starts_at !== undefined) data.special_starts_at = new Date(parsed.data.special_starts_at)
    if (parsed.data.special_ends_at !== undefined) data.special_ends_at = new Date(parsed.data.special_ends_at)

    const updated = await db.menuItem.update({ where: { id }, data })
    return jsonSuccess(updated)
  } catch (e) {
    return handleError(e)
  }
}
