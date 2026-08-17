# SwadLink Waiter Firebase deployment

1. Add the Android app in Firebase using package `np.swadlink.swadlink_waiter`.
2. Place `google-services.json` in `android/app/` for release builds.
3. Enable Firebase Cloud Messaging HTTP v1.
4. Set `FIREBASE_SERVICE_ACCOUNT_JSON` on the frontend server to the complete service-account JSON.
5. Set `CRON_SECRET` and call `POST /api/internal/notifications/repeat-due` every 30 seconds where the deployment platform supports sub-minute schedules. The authenticated app polling path also dispatches due repeats.
6. Verify Android notification permission, DND access for the urgent channel, token registration, test alert, foreground delivery, background delivery, and notification-tap routing.

Existing web push continues to use the VAPID environment variables independently.
