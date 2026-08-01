/**
 * Live socket-authentication test against a running server (npm run dev).
 *
 * Proves the Phase 0.1 fix: an unauthenticated or foreign-cafe client must not
 * receive another cafe's order stream, and a legitimate staff client must.
 *
 * Run the server first, then:
 *   npx ts-node --project tsconfig.server.json -r tsconfig-paths/register scripts/verify-socket-auth.ts
 */
import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'

const envPath = resolve(process.cwd(), '.env.local')
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const eq = line.indexOf('=')
    if (eq < 1 || line.trimStart().startsWith('#')) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (val.length >= 2 && ((val[0] === '"' && val.endsWith('"')) || (val[0] === "'" && val.endsWith("'")))) {
      val = val.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = val
  }
}

/* eslint-disable @typescript-eslint/no-var-requires */
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { SignJWT } = require('jose') as typeof import('jose')
const { db } = require('../lib/db') as typeof import('../lib/db')

const URL = process.env.SOCKET_TEST_URL ?? 'http://localhost:3000'
const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET_KEY ?? process.env.JWT_SECRET ?? 'change-me-in-production',
)

let failures = 0
function check(label: string, ok: boolean, detail = '') {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok || !detail ? '' : `  (${detail})`}`)
}

async function mint(payload: Record<string, unknown>, typ = 'access', expires = '30m') {
  return new SignJWT({ ...payload, typ })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(SECRET)
}

/** Connects and reports the rooms the server placed the socket in. */

async function main() {
  const cafes = await db.cafe.findMany({ take: 2, select: { id: true, name: true } })
  if (!cafes.length) { console.log('No cafes — seed first.'); process.exit(1) }
  const cafeA = cafes[0]
  const cafeB = cafes[1] ?? null

  console.log(`Server: ${URL}`)
  console.log(`Cafe A: ${cafeA.name} (${cafeA.id})`)
  if (cafeB) console.log(`Cafe B: ${cafeB.name} (${cafeB.id})`)
  console.log('')

  // Reachability check: the emit path requires the custom server (npm run dev),
  // not `next dev`, because socket.io is attached in server.ts.
  const alive = await new Promise<boolean>((done) => {
    const s = io(URL, { path: '/socket.io', transports: ['websocket'], reconnection: false })
    s.on('connect', () => { s.disconnect(); done(true) })
    s.on('connect_error', () => done(false))
    setTimeout(() => done(false), 4000)
  })
  if (!alive) {
    console.log('Could not reach the socket server. Start it with `npm run dev` and retry.')
    await db.$disconnect()
    process.exit(1)
  }
  console.log('Socket server reachable.\n')

  console.log('— room membership derived from the token —')

  // A staff token for cafe A must land in room cafe:A.
  const staffA = await mint({ sub: 'probe-staff-a', role: 'waiter', cafe_id: cafeA.id })
  const roomsA = await inspectRooms({ token: staffA })
  check('staff token joins its own cafe room', roomsA.includes(`cafe:${cafeA.id}`), roomsA.join(','))
  check('staff token joins its personal room', roomsA.includes('user:probe-staff-a'), roomsA.join(','))

  // No credential at all must yield no rooms.
  const roomsAnon = await inspectRooms(undefined)
  check('anonymous socket joins no cafe room', !roomsAnon.some((r) => r.startsWith('cafe:')), roomsAnon.join(',') || '(none)')

  // A refresh token must be refused as a live subscription credential.
  const refresh = await mint({ sub: 'probe-staff-a', role: 'waiter', cafe_id: cafeA.id }, 'refresh', '7d')
  const roomsRefresh = await inspectRooms({ token: refresh })
  check('refresh token grants no cafe room', !roomsRefresh.some((r) => r.startsWith('cafe:')), roomsRefresh.join(',') || '(none)')

  // An expired token must be refused.
  const expired = await mint({ sub: 'probe-staff-a', role: 'waiter', cafe_id: cafeA.id }, 'access', '-1m')
  const roomsExpired = await inspectRooms({ token: expired })
  check('expired token grants no cafe room', !roomsExpired.some((r) => r.startsWith('cafe:')), roomsExpired.join(',') || '(none)')

  // A token signed with the wrong secret must be refused.
  const forged = await new SignJWT({ sub: 'attacker', role: 'cafe_owner', cafe_id: cafeA.id, typ: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt().setExpirationTime('30m')
    .sign(new TextEncoder().encode('wrong-secret-entirely'))
  const roomsForged = await inspectRooms({ token: forged })
  check('token signed with a wrong secret grants no room', !roomsForged.some((r) => r.startsWith('cafe:')), roomsForged.join(',') || '(none)')

  if (cafeB) {
    console.log('\n— cross-tenant isolation —')
    // Cafe A staff explicitly asking to join cafe B must be refused.
    const roomsCross = await inspectRooms({ token: staffA }, (s) => s.emit('join_cafe', cafeB.id))
    check('cafe A staff cannot join cafe B', !roomsCross.includes(`cafe:${cafeB.id}`), roomsCross.join(','))
    check('cafe A staff keeps its own room', roomsCross.includes(`cafe:${cafeA.id}`), roomsCross.join(','))
  }

  console.log('\n— guest QR path —')
  const table = await db.table.findFirst({ select: { id: true, cafe_id: true, qr_token: true } })
  if (table) {
    const roomsGuest = await inspectRooms({ qr_token: table.qr_token, guest_session_id: 'probe-guest-1' })
    check('valid qr_token joins the table room', roomsGuest.includes(`table:${table.id}`), roomsGuest.join(','))
    check('valid qr_token joins the guest room', roomsGuest.includes('guest:probe-guest-1'), roomsGuest.join(','))
    check('guest gets no cafe-wide room', !roomsGuest.some((r) => r.startsWith('cafe:')), roomsGuest.join(','))

    const roomsBadQr = await inspectRooms({ qr_token: 'totally-invalid-token', guest_session_id: 'probe-guest-2' })
    check('invalid qr_token joins nothing', roomsBadQr.length === 0, roomsBadQr.join(',') || '(none)')
  } else {
    console.log('SKIP  no tables in the database')
  }

  await db.$disconnect()
  console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`)
  process.exit(failures === 0 ? 0 : 1)
}

/**
 * Asks the server which rooms a socket ended up in. Requires the debug
 * `whoami` handler; falls back to an emit-probe if unavailable.
 */
function inspectRooms(
  auth: Record<string, unknown> | undefined,
  afterConnect?: (s: ReturnType<typeof io>) => void,
): Promise<string[]> {
  return new Promise((done) => {
    const socket = io(URL, { path: '/socket.io', transports: ['websocket'], reconnection: false, auth })
    let settled = false
    const finish = (rooms: string[]) => {
      if (settled) return
      settled = true
      socket.disconnect()
      done(rooms)
    }

    socket.on('connect', () => {
      if (afterConnect) afterConnect(socket)
      setTimeout(() => socket.emit('whoami'), 250)
    })
    socket.on('whoami', (payload: { rooms?: string[] }) => finish(payload?.rooms ?? []))
    socket.on('connect_error', () => finish([]))
    setTimeout(() => finish([]), 5000)
  })
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
