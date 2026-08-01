import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { SignJWT } from 'jose'
import { redis } from '@/lib/redis'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY ?? process.env.JWT_SECRET ?? 'change-me-in-production')

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const error = url.searchParams.get('error')

  const frontendOrigin = url.origin

  if (error || !code || !state) {
    return NextResponse.redirect(`${frontendOrigin}/auth/login?error=oauth_cancelled`)
  }

  const stored = await redis.get(`oauth_state:${state}`)
  if (!stored) {
    return NextResponse.redirect(`${frontendOrigin}/auth/login?error=oauth_expired`)
  }
  await redis.del(`oauth_state:${state}`)

  const { intent, next } = JSON.parse(stored) as { intent: string; next: string }

  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI
    || `${frontendOrigin}/api/auth/google/callback`

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${frontendOrigin}/auth/login?error=oauth_token_failed`)
  }

  const tokenData = await tokenRes.json()
  const idToken = tokenData.id_token as string | undefined
  const accessToken = tokenData.access_token as string

  let googleEmail: string
  let googleName: string

  if (idToken) {
    const payload = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64').toString())
    googleEmail = payload.email
    googleName = payload.name || payload.email.split('@')[0]
  } else {
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    const userInfo = await userInfoRes.json()
    googleEmail = userInfo.email
    googleName = userInfo.name || userInfo.email.split('@')[0]
  }

  if (!googleEmail) {
    return NextResponse.redirect(`${frontendOrigin}/auth/login?error=oauth_no_email`)
  }

  const normalizedEmail = googleEmail.trim().toLowerCase()
  const isCustomerIntent = intent === 'customer'

  const existingUsers = await db.user.findMany({ where: { email: normalizedEmail } })

  let user

  if (existingUsers.length > 0) {
    if (isCustomerIntent) {
      user = existingUsers.find(u => u.role === 'customer') || existingUsers[0]
    } else {
      user = existingUsers.find(u => u.role !== 'customer') || existingUsers[0]
    }

    if (isCustomerIntent && user.role !== 'customer') {
      const ticket = await new SignJWT({ conflict: true, typ: 'oauth_ticket' })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('2m')
        .sign(JWT_SECRET)
      const params = new URLSearchParams({ error: 'conflict', ticket })
      return NextResponse.redirect(`${frontendOrigin}/auth/oauth/callback?${params.toString()}`)
    }

    if (!user.is_active) {
      return NextResponse.redirect(`${frontendOrigin}/auth/login?error=account_disabled`)
    }

    await db.user.update({
      where: { id: user.id },
      data: { last_login_at: new Date(), name: user.name || googleName },
    })
  } else {
    const randomPassword = crypto.randomBytes(32).toString('hex')
    const passwordHash = await hashPassword(randomPassword)

    user = await db.user.create({
      data: {
        name: googleName,
        email: normalizedEmail,
        password_hash: passwordHash,
        role: 'customer',
        is_active: true,
        last_login_at: new Date(),
      },
    })
  }

  const ticket = await new SignJWT({ sub: user.id, role: user.role, cafe_id: user.cafe_id, typ: 'oauth_ticket' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('2m')
    .sign(JWT_SECRET)

  const callbackParams = new URLSearchParams({ ticket })
  if (next && next !== '/') callbackParams.set('next', next)

  return NextResponse.redirect(`${frontendOrigin}/auth/oauth/callback?${callbackParams.toString()}`)
}
