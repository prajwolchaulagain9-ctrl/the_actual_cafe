import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { redis } from '@/lib/redis'

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID
  if (!clientId) {
    return NextResponse.json({ error: { code: 'CONFIG_ERROR', message: 'Google OAuth is not configured.' } }, { status: 500 })
  }

  const url = new URL(req.url)
  const intent = url.searchParams.get('intent') || 'customer'
  const next = url.searchParams.get('next') || '/'

  const state = crypto.randomBytes(24).toString('hex')
  await redis.set(`oauth_state:${state}`, JSON.stringify({ intent, next }), 'EX', 600)

  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI
    || `${url.origin}/api/auth/google/callback`

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'offline',
    prompt: 'select_account',
  })

  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`)
}
