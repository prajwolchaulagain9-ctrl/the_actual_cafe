import webpush from 'web-push'
import { db } from '@/lib/db'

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
// Delivered via the HTTP v1 API. Kept deliberately dependency-free: pulling in
// firebase-admin for one POST would add a large dependency and a service-account
// lifecycle to a codebase that currently has neither.
//
// Without FCM_SERVER_KEY configured this is a no-op, so the web app and the
// existing web-push path are entirely unaffected.

type FcmRow = { token: string; platform: string }

async function deliverFcm(rows: FcmRow[], payload: PushPayload) {
  const serverKey = process.env.FCM_SERVER_KEY
  if (!serverKey || rows.length === 0) return

  await Promise.allSettled(
    rows.map(async (row) => {
      try {
        const res = await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            Authorization: `key=${serverKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to: row.token,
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
          }),
        })

        if (!res.ok) {
          console.warn('[push] fcm delivery failed', res.status)
          return
        }

        // FCM answers 200 with a per-token error for a dead registration, so
        // the body has to be inspected to prune. Otherwise the table fills with
        // tokens for uninstalled apps and every send slows down.
        const json = (await res.json().catch(() => null)) as
          | { failure?: number; results?: Array<{ error?: string }> }
          | null
        const error = json?.results?.[0]?.error
        if (error === 'NotRegistered' || error === 'InvalidRegistration') {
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
  roles: ('waiter' | 'kitchen_staff')[],
  payload: PushPayload
): Promise<void> {
  const where = { user: { cafe_id: cafeId, role: { in: roles }, is_active: true } }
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
