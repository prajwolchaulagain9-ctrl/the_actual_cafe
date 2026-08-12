# Notification sounds — 3 files required, not yet present

Android resolves a channel's sound by **resource name** at the moment the
channel is created. Three things follow from that:

1. The files must sit in `android/app/src/main/res/raw/` with these exact names.
2. Lowercase letters, digits and underscores only — a capital letter, a hyphen,
   or a dot makes the resource fail to compile. This document used to live in
   `res/raw/` itself and broke the Android build for exactly that reason
   (`README.md` has capitals and a dot), which is why it now lives here. Nothing
   but sound files belongs in that directory.
3. **Channels are immutable once created.** If the app runs without these files,
   Android registers the channels with the default sound and will keep using it
   even after you add the files. Fixing it then requires uninstalling the app
   (or clearing its data) so the channels are recreated.

So: add these before the first run on a device you care about.

| File | Channel | Used for |
| --- | --- | --- |
| `call_waiter.mp3` | `urgent_service` | A customer called for service. Loudest class, bypasses Do Not Disturb. |
| `order_ready.mp3` | `kitchen_ready` | Food is up and needs running. |
| `new_order.mp3` | `new_order` | A new order landed. |

`.ogg` also works; if you use it, update `sound:` in
`apps/swadlink_core/lib/src/notifications/notification_channels.dart` — the
channel definitions name these without an extension.

## What they should sound like

The point of three distinct sounds is that a waiter mid-service identifies the
event **without looking at the screen**. That is the difference between a
10-second and a 60-second response to a waiting customer.

- Keep each under ~2 seconds.
- Make them obviously different from each other, not three variations of a
  chime.
- `call_waiter` should be the most attention-grabbing — it plays through Do Not
  Disturb, so it will interrupt someone who has deliberately silenced
  their phone.

## Verifying

After adding the files and reinstalling:

```bash
adb shell dumpsys notification | grep -A3 urgent_service
```

The channel's sound URI should point at your resource, not
`content://settings/system/notification_sound`.
