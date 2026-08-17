import webpush from 'web-push'
import { db } from '@/lib/db'
import crypto from 'crypto'

// Server-side Web Push helper. Fire-and-forget by design: push delivery must
// never fail the HTTP request that triggered it. All errors are swallowed and
// logged; dead subscriptions (404/410) are pruned so the table self-heals.

export type PushPayload = {
  title: string
  body: string
  url?: string
  tag?: string
  /**
   * Notification class, used by the native apps to pick an Android channel (and
   * therefore the sound and DND behaviour). Web push ignores it.
   *
   * Must match the channel ids in
   * `apps/swadlink_core/lib/src/notifications/notification_channels.dart`.
   */
  channel?: 'urgent_service' | 'kitchen_ready' | 'new_order' | 'general'
  /** Event name, so the app can route if `channel` is absent. */
  eventType?: string
}

let vapidReady = false

function ensureVapid(): boolean {
  if (vapidReady) return true
  const subject = process.env.VAPID_SUBJECT
  const publicKey = process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!subject || !publicKey || !privateKey) return false
  webpush.setVapidDetails(subject, publicKey, privateKey)
  vapidReady = true
  return true
}

type SubscriptionRow = {
  endpoint: string
  p256dh: string
  auth: string
}

async function deliver(subscriptions: SubscriptionRow[], payload: PushPayload) {
  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(payload)
        )
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode
        if (statusCode === 404 || statusCode === 410) {
          // Subscription is gone (user revoked permission, browser wiped data).
          await db.pushSubscription.delete({ where: { endpoint: sub.endpoint } }).catch(() => undefined)
        } else {
          console.warn('[push] delivery failed', statusCode ?? err)
        }
      }
    })
  )
}

// ─── FCM (native apps) ──────────────────────────────────────────────────────
//
// Delivered via the FCM HTTP v1 API using a service-account JSON value in
// FIREBASE_SERVICE_ACCOUNT_JSON. Keeping token minting here avoids a heavy
// firebase-admin dependency while still using Google's supported API.

type FcmRow = { token: string; platform: string }

async function deliverFcm(rows: FcmRow[], payload: PushPayload) {
  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  if (!rawServiceAccount || rows.length === 0) return
  let serviceAccount: { client_email: string; private_key: string; project_id: string }
  try { serviceAccount = JSON.parse(rawServiceAccount) } catch { console.warn('[push] invalid Firebase service account JSON'); return }
  const now = Math.floor(Date.now() / 1000)
  const b64 = (value: string | Buffer) => Buffer.from(value).toString('base64url')
  const assertionHeader = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const assertionPayload = b64(JSON.stringify({ iss: serviceAccount.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }))
  const assertion = `${assertionHeader}.${assertionPayload}.${b64(crypto.sign('RSA-SHA256', Buffer.from(`${assertionHeader}.${assertionPayload}`), serviceAccount.private_key))}`
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) }).catch(() => null)
  const oauth = tokenResponse?.ok ? await tokenResponse.json() as { access_token?: string } : null
  if (!oauth?.access_token) { console.warn('[push] could not obtain FCM access token'); return }

  await Promise.allSettled(
    rows.map(async (row) => {
      try {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${oauth.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
            token: row.token,
            // `data` rather than `notification`: a data-only message is handed
            // to the app even in the background, which is what lets it choose
            // the channel (and therefore the sound) rather than letting the OS
            // render a default one.
            data: {
              title: payload.title,
              body: payload.body,
              url: payload.url ?? '',
              tag: payload.tag ?? '',
              channel: payload.channel ?? 'general',
              event_type: payload.eventType ?? '',
            },
            android: { priority: 'high' },
            apns: {
              headers: { 'apns-priority': '10' },
              payload: { aps: { 'content-available': 1 } },
            },
            },
          }),
        })

        if (!res.ok) {
          console.warn('[push] fcm delivery failed', res.status)
          return
        }

        const json = await res.json().catch(() => null) as { error?: { status?: string } } | null
        if (json?.error?.status === 'UNREGISTERED' || json?.error?.status === 'INVALID_ARGUMENT') {
          await db.fcmToken.deleteMany({ where: { token: row.token } }).catch(() => undefined)
        }
      } catch (err) {
        console.warn('[push] fcm delivery threw', err)
      }
    })
  )
}

export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<void> {
  if (userIds.length === 0) return
  // Web and native are independent: a VAPID misconfiguration must not stop
  // native alerts, and vice versa.
  await Promise.allSettled([
    (async () => {
      if (!ensureVapid()) return
      const subs = await db.pushSubscription.findMany({ where: { user_id: { in: userIds } } })
      await deliver(subs, payload)
    })(),
    (async () => {
      const rows = await db.fcmToken.findMany({
        where: { user_id: { in: userIds } },
        select: { token: true, platform: true },
      })
      await deliverFcm(rows, payload)
    })(),
  ]).catch(() => undefined)
}

export async function sendPushToRoleInCafe(
  cafeId: string,
  roles: ('staff' | 'waiter' | 'kitchen_staff')[],
  payload: PushPayload
): Promise<void> {
  const where = { user: { cafe_id: cafeId, role: { in: roles }, is_active: true, is_available: true } }
  await Promise.allSettled([
    (async () => {
      if (!ensureVapid()) return
      const subs = await db.pushSubscription.findMany({ where })
      await deliver(subs, payload)
    })(),
    (async () => {
      const rows = await db.fcmToken.findMany({
        where,
        select: { token: true, platform: true },
      })
      await deliverFcm(rows, payload)
    })(),
  ]).catch(() => undefined)
}
