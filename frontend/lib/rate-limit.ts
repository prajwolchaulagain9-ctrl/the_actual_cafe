import { redis } from '@/lib/redis'
import { NextRequest } from 'next/server'
import { jsonError } from '@/lib/api-utils'

function getClientIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? req.headers.get('x-real-ip')
    ?? 'unknown'
}

export async function checkRateLimit(
  req: NextRequest,
  key: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<{ limited: boolean; count: number }> {
  const redisKey = `rl:${key}`
  const count = await redis.incr(redisKey)
  if (count === 1) {
    await redis.expire(redisKey, windowSeconds)
  }
  return { limited: count > maxRequests, count }
}

export async function rateLimitByIp(
  req: NextRequest,
  prefix: string,
  maxRequests: number,
  windowSeconds: number,
) {
  const ip = getClientIp(req)
  return checkRateLimit(req, `${prefix}:${ip}`, maxRequests, windowSeconds)
}

export async function rateLimitByUser(
  req: NextRequest,
  userId: string,
  prefix: string,
  maxRequests: number,
  windowSeconds: number,
) {
  return checkRateLimit(req, `${prefix}:${userId}`, maxRequests, windowSeconds)
}

export function rateLimitedResponse() {
  return jsonError('RATE_LIMITED', 'Too many requests. Please try again later.', 429)
}
