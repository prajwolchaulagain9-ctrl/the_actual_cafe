import { NextRequest } from 'next/server'
import { requirePlatformAdmin, jsonSuccess, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin(req)
    const { searchParams } = new URL(req.url)
    const action = searchParams.get('action')
    const limit = parseInt(searchParams.get('limit') ?? '50')
    const offset = parseInt(searchParams.get('offset') ?? '0')

    const where: Record<string, unknown> = {}
    if (action) where.action = action

    const logs = await db.auditLog.findMany({
      where,
      orderBy: { created_at: 'desc' },
      skip: offset,
      take: limit,
    })

    const actorIds = Array.from(new Set(logs.map(l => l.actor_id).filter(Boolean))) as string[]
    const actors = actorIds.length ? await db.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, name: true, email: true, role: true },
    }) : []
    const actorMap = Object.fromEntries(actors.map(a => [a.id, a]))

    return jsonSuccess(logs.map(l => ({
      ...l,
      actor_name: l.actor_id ? actorMap[l.actor_id]?.name ?? null : null,
      actor_email: l.actor_id ? actorMap[l.actor_id]?.email ?? null : null,
      created_at: l.created_at.toISOString(),
    })))
  } catch (e) {
    return handleError(e)
  }
}
