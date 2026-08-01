import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'
import { verifyPassword, hashPassword, enforcePasswordPolicy, checkPasswordHistory, rememberPassword } from '@/lib/auth'
import { writeAuditLog } from '@/lib/audit'
import { z } from 'zod'

const Schema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8),
})

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req)

    const body = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return jsonError('VALIDATION_ERROR', parsed.error.message, 422)

    const { current_password, new_password } = parsed.data

    if (!(await verifyPassword(current_password, user.password_hash))) {
      await writeAuditLog({
        request: req, action: 'auth.change_password', status: 'failure',
        actor_id: user.id, actor_role: user.role,
        resource_type: 'user', resource_id: user.id,
        new_value: { reason: 'wrong_current_password' },
      })
      return jsonError('INVALID_PASSWORD', 'Current password is incorrect.', 400)
    }

    if (current_password === new_password) {
      return jsonError('SAME_PASSWORD', 'New password must differ from current password.', 400)
    }

    const policyErrors = enforcePasswordPolicy(new_password, user.name, user.email)
    if (policyErrors.length > 0) {
      return jsonError('WEAK_PASSWORD', policyErrors.join(' '), 400)
    }

    const newHash = await hashPassword(new_password)
    const inHistory = await checkPasswordHistory(user.id, newHash)
    if (inHistory) {
      return jsonError('PASSWORD_REUSED', 'Cannot reuse a recent password.', 400)
    }

    await db.user.update({
      where: { id: user.id },
      data: {
        password_hash: newHash,
        force_password_change: false,
        password_changed_at: new Date(),
      },
    })

    await rememberPassword(user.id, newHash)

    await writeAuditLog({
      request: req, action: 'auth.change_password', status: 'success',
      actor_id: user.id, actor_role: user.role,
      resource_type: 'user', resource_id: user.id,
    })

    return jsonSuccess({ message: 'Password updated successfully.' })
  } catch (e) {
    return handleError(e)
  }
}
