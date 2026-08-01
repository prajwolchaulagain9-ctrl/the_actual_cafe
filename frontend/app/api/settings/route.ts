import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { Prisma } from '@prisma/client'
import { requireCafeManager, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { verifyPassword } from '@/lib/auth'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'
import crypto from 'crypto'

const UpdateSettingsSchema = z.object({
  cafe_name: z.string().max(100).optional(),
  cafe_name_ne: z.string().max(100).optional(),
  description: z.string().max(500).optional(),
  address: z.string().max(255).optional(),
  phone: z.string().max(10).optional(),
  email: z.string().email().optional(),
  pan_number: z.string().optional(),
  vat_percentage: z.number().min(0).max(100).optional(),
  currency: z.string().length(3).optional(),
  receipt_footer_en: z.string().max(500).optional(),
  receipt_footer_ne: z.string().max(500).optional(),
  logo_url: z.string().max(500).optional(),
  image_url: z.string().max(500).optional(),
  customer_theme: z.record(z.string(), z.unknown()).optional(),
  timezone: z.string().max(50).optional(),
  esewa_id: z.string().optional(),
  khalti_public_key: z.string().optional(),
  enabled_locales: z.array(z.string()).optional(),
})

const SENSITIVE_FIELDS = new Set(['pan_number', 'esewa_id', 'khalti_public_key'])

function encryptValue(value: string): string {
  const key = process.env.SETTINGS_ENCRYPTION_KEY ?? process.env.JWT_SECRET_KEY ?? 'change-me'
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv('aes-256-cbc', crypto.createHash('sha256').update(key).digest(), iv)
  let encrypted = cipher.update(value, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  return iv.toString('hex') + ':' + encrypted
}

function decryptValue(encrypted: string): string {
  try {
    const key = process.env.SETTINGS_ENCRYPTION_KEY ?? process.env.JWT_SECRET_KEY ?? 'change-me'
    const [ivHex, data] = encrypted.split(':')
    if (!ivHex || !data) return encrypted
    const decipher = crypto.createDecipheriv('aes-256-cbc', crypto.createHash('sha256').update(key).digest(), Buffer.from(ivHex, 'hex'))
    let decrypted = decipher.update(data, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    return decrypted
  } catch {
    return encrypted
  }
}

function maskValue(value: string | null): string | null {
  if (!value) return null
  const decrypted = decryptValue(value)
  if (decrypted.length <= 4) return '****'
  return '****' + decrypted.slice(-4)
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireCafeManager(req)
    const settings = await db.cafeSettings.findUnique({ where: { cafe_id: user.cafe_id! } })
    if (!settings) return jsonError('NOT_FOUND', 'Settings not found.', 404)

    return jsonSuccess({
      ...settings,
      pan_number: maskValue(settings.pan_number),
      esewa_id: maskValue(settings.esewa_id),
      khalti_public_key: maskValue(settings.khalti_public_key),
    })
  } catch (e) {
    return handleError(e)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireCafeManager(req)
    const body = await req.json()
    const parsed = UpdateSettingsSchema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const hasSensitive = Object.keys(parsed.data).some(k => SENSITIVE_FIELDS.has(k))
    if (hasSensitive) {
      const adminPassword = req.headers.get('x-admin-password')
      if (!adminPassword) return jsonError('PASSWORD_REQUIRED', 'Password confirmation required for sensitive changes.', 403)
      const valid = await verifyPassword(adminPassword, user.password_hash)
      if (!valid) return jsonError('INVALID_PASSWORD', 'Password is incorrect.', 403)
    }

    const data: Record<string, unknown> = { ...parsed.data }
    for (const field of Array.from(SENSITIVE_FIELDS)) {
      if (data[field] && typeof data[field] === 'string') {
        data[field] = encryptValue(data[field] as string)
      }
    }

    const settings = await db.cafeSettings.update({
      where: { cafe_id: user.cafe_id! },
      data: data as Prisma.CafeSettingsUpdateInput,
    })

    await writeAuditLog({
      request: req, action: 'settings.update', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'cafe_settings', resource_id: user.cafe_id!,
      new_value: { fields_changed: Object.keys(parsed.data) },
    })

    return jsonSuccess({
      ...settings,
      pan_number: maskValue(settings.pan_number),
      esewa_id: maskValue(settings.esewa_id),
      khalti_public_key: maskValue(settings.khalti_public_key),
    })
  } catch (e) {
    return handleError(e)
  }
}
