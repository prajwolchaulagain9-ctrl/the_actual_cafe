import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { db } from './db'

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY ?? process.env.JWT_SECRET ?? 'change-me-in-production')
const ACCESS_EXPIRES = '30m'
const REFRESH_EXPIRES = '7d'
const CUSTOMER_ACCESS_EXPIRES = '60m'

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash)
}

const DUMMY_HASH = '$2a$12$LJ3m4ys3Lk0TswHgZQafEe7mClZTRNeIHkMbhBi.5HY4huE0IRWWK'

export async function timingSafeVerify(password: string, hash: string | null): Promise<boolean> {
  return bcrypt.compare(password, hash ?? DUMMY_HASH)
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function signAccessToken(payload: Record<string, unknown>, isCustomer = false) {
  const jti = crypto.randomUUID()
  return new SignJWT({ ...payload, typ: 'access', jti })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(isCustomer ? CUSTOMER_ACCESS_EXPIRES : ACCESS_EXPIRES)
    .sign(SECRET)
}

export async function signRefreshToken(payload: Record<string, unknown>) {
  const jti = crypto.randomUUID()
  return new SignJWT({ ...payload, typ: 'refresh', jti })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(REFRESH_EXPIRES)
    .sign(SECRET)
}

export async function verifyToken(token: string) {
  const { payload } = await jwtVerify(token, SECRET)
  return payload
}

export function getTokenFromHeader(authHeader: string | null) {
  if (!authHeader?.startsWith('Bearer ')) return null
  return authHeader.slice(7)
}

export function enforcePasswordPolicy(
  password: string,
  name?: string | null,
  email?: string | null,
): string[] {
  const errors: string[] = []
  if (password.length < 8) errors.push('Password must be at least 8 characters.')
  if (password.length > 128) errors.push('Password must be at most 128 characters.')
  if (!/[A-Z]/.test(password)) errors.push('Password must contain at least one uppercase letter.')
  if (!/[a-z]/.test(password)) errors.push('Password must contain at least one lowercase letter.')
  if (!/\d/.test(password)) errors.push('Password must contain at least one digit.')
  if (name && password.toLowerCase().includes(name.toLowerCase())) {
    errors.push('Password must not contain your name.')
  }
  if (email) {
    const localPart = email.split('@')[0]
    if (localPart && password.toLowerCase().includes(localPart.toLowerCase())) {
      errors.push('Password must not contain your email.')
    }
  }
  return errors
}

export async function checkPasswordHistory(userId: string, newPasswordHash: string): Promise<boolean> {
  const history = await db.passwordHistory.findMany({
    where: { user_id: userId },
    orderBy: { created_at: 'desc' },
    take: 5,
  })
  for (const entry of history) {
    if (entry.password_hash === newPasswordHash) return true
  }
  return false
}

export async function rememberPassword(userId: string, passwordHash: string) {
  await db.passwordHistory.create({
    data: { user_id: userId, password_hash: passwordHash },
  })
}
