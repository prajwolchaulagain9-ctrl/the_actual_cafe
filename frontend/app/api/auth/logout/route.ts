import { NextRequest, NextResponse } from 'next/server'
import { handleError } from '@/lib/api-utils'
import { redis } from '@/lib/redis'
import { verifyToken } from '@/lib/auth'
import { writeAuditLog } from '@/lib/audit'
import { cookies } from 'next/headers'

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('access_token')?.value
    if (token) {
      try {
        const payload = await verifyToken(token)
        if (payload.sub) {
          await redis.del(`refresh:${payload.sub}`)
          if (payload.jti) {
            const exp = payload.exp ? (payload.exp as number) - Math.floor(Date.now() / 1000) : 1800
            await redis.set(`blacklist:${payload.jti}`, '1', 'EX', Math.max(exp, 60))
          }
          await writeAuditLog({
            request: req, action: 'auth.logout', status: 'success',
            actor_id: payload.sub as string, resource_type: 'user',
            resource_id: payload.sub as string,
          })
        }
      } catch { /* token already expired */ }
    }

    const res = NextResponse.json({ message: 'Logged out.' })
    res.cookies.set('access_token', '', { maxAge: 0, path: '/' })
    res.cookies.set('refresh_token', '', { maxAge: 0, path: '/' })
    res.cookies.set('csrf_token', '', { maxAge: 0, path: '/' })
    return res
  } catch (e) {
    return handleError(e)
  }
}
