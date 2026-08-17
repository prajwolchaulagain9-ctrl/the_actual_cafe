import { NextResponse } from 'next/server'
import { verifyToken, getTokenFromHeader } from './auth'
import { db } from './db'
import { redis } from './redis'
import { cookies } from 'next/headers'
import { isStaff, isCafeManager } from './order-utils'
import { canUseFeature } from './plan-utils'

export function jsonError(
  code: string,
  message: string,
  status: number
) {
  return NextResponse.json({ error: { code, message } }, { status })
}

export function jsonSuccess(data: unknown, status = 200) {
  return NextResponse.json(data, { status })
}

export async function getCurrentUser(request: Request) {
  const authHeader = request.headers.get('authorization')
  let token = getTokenFromHeader(authHeader)

  if (!token) {
    const cookieStore = await cookies()
    token = cookieStore.get('access_token')?.value ?? null
  }

  if (!token) return null

  try {
    const payload = await verifyToken(token)
    if (!payload.sub) return null
    const jti = payload.jti as string | undefined
    if (jti) {
      const blacklisted = await redis.get(`blacklist:${jti}`)
      if (blacklisted) return null
    }
    const deviceId = typeof payload.device_id === 'string' ? payload.device_id : null
    if (deviceId) {
      const deviceSession = await db.deviceSession.findUnique({
        where: {
          user_id_device_id: {
            user_id: payload.sub as string,
            device_id: deviceId,
          },
        },
        select: { revoked_at: true },
      })
      if (!deviceSession || deviceSession.revoked_at) return null
    }
    const user = await db.user.findUnique({ where: { id: payload.sub as string } })
    if (!user || !user.is_active) return null
    return user
  } catch {
    return null
  }
}

export async function getOptionalUser(request: Request) {
  return getCurrentUser(request)
}

export async function requireUser(request: Request) {
  const user = await getCurrentUser(request)
  if (!user) {
    throw new AuthError('NOT_AUTHENTICATED', 'Session expired. Please log in again.', 401)
  }
  return user
}

export async function requireStaff(request: Request) {
  const user = await requireUser(request)
  if (!isStaff(user.role)) {
    throw new AuthError('FORBIDDEN', 'Staff access required.', 403)
  }
  return user
}

export async function requireCafeManager(request: Request) {
  const user = await requireUser(request)
  if (!isCafeManager(user.role)) {
    throw new AuthError('FORBIDDEN', 'Manager access required.', 403)
  }
  return user
}

export async function requireCafeOwner(request: Request) {
  const user = await requireUser(request)
  if (user.role !== 'cafe_owner' && user.role !== 'platform_admin') {
    throw new AuthError('FORBIDDEN', 'Owner access required.', 403)
  }
  return user
}

export async function requireCustomer(request: Request) {
  const user = await requireUser(request)
  if (user.role !== 'customer') {
    throw new AuthError('FORBIDDEN', 'Customer access required.', 403)
  }
  return user
}

export async function requirePlatformAdmin(request: Request) {
  const user = await requireUser(request)
  if (user.role !== 'platform_admin') {
    throw new AuthError('FORBIDDEN', 'Platform admin access only.', 403)
  }
  return user
}

export async function requireCanViewAnalytics(request: Request) {
  const user = await requireUser(request)
  if (user.role === 'platform_admin') return user
  if (isCafeManager(user.role)) return user
  if (user.can_view_analytics) return user
  throw new AuthError('FORBIDDEN', 'Analytics access required.', 403)
}

export async function requirePlanFeature(request: Request, feature: string) {
  const user = await requireStaff(request)
  if (user.role === 'platform_admin') return user
  if (!user.cafe_id) throw new AuthError('FORBIDDEN', 'No cafe assigned.', 403)
  const cafe = await db.cafe.findUnique({ where: { id: user.cafe_id } })
  if (!cafe) throw new AuthError('NOT_FOUND', 'Cafe not found.', 404)
  if (!canUseFeature(cafe.plan_tier, feature)) {
    throw new AuthError('FEATURE_LOCKED', `This feature requires an upgraded plan.`, 403)
  }
  return user
}

export function getBranchContext(request: Request): string | null {
  return request.headers.get('x-branch-id')
}

export async function resolveBranchId(request: Request, user: { role: string; cafe_id: string | null }): Promise<string | null> {
  if (user.role === 'branch_admin') return user.cafe_id
  const requestedBranch = getBranchContext(request)
  if (!requestedBranch) return user.cafe_id
  if (user.role === 'platform_admin') return requestedBranch
  const branch = await db.cafe.findUnique({ where: { id: requestedBranch } })
  if (!branch) throw new AuthError('NOT_FOUND', 'Branch not found.', 404)
  if (user.cafe_id) {
    const userCafe = await db.cafe.findUnique({ where: { id: user.cafe_id } })
    if (userCafe && branch.brand_id !== userCafe.brand_id) {
      throw new AuthError('FORBIDDEN', "You don't have access to that branch.", 403)
    }
  }
  return branch.id
}

export class AuthError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status: number) {
    super(message)
    this.code = code
    this.status = status
  }
}

export function handleError(error: unknown) {
  if (error instanceof AuthError) {
    return jsonError(error.code, error.message, error.status)
  }
  console.error('[API Error]', error)
  return jsonError('INTERNAL_ERROR', 'Something went wrong.', 500)
}
