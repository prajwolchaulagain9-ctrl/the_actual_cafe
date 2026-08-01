'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

// Floor-staff roles that should receive OS-level push notifications.
// Complement of SILENT_ROLES in StaffNotificationProvider — cafe managers and
// admins are intentionally excluded so they never see the permission prompt.
const PUSH_ROLES = new Set(['WAITER', 'KITCHEN_STAFF', 'STAFF']);

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const base64Safe = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64Safe);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export type PushRegistrationState = {
  supported: boolean;
  permission: NotificationPermission | 'unknown';
  subscribed: boolean;
  error: string | null;
  requestPermission: () => Promise<void>;
};

export function usePushRegistration(): PushRegistrationState {
  const { user } = useAuthStore();
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | 'unknown'>('unknown');
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const register = useCallback(async (askPermission: boolean) => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      // Older Safari / desktop Safari < 16 — degrade silently.
      setSupported(false);
      return;
    }
    setSupported(true);

    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;

    let currentPermission: NotificationPermission = Notification.permission;
    if (currentPermission === 'default' && askPermission) {
      currentPermission = await Notification.requestPermission();
    }
    setPermission(currentPermission);
    if (currentPermission !== 'granted') return;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const { data } = await api.get('/push/public-key');
      const key = data?.key as string | undefined;
      if (!key) return;
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
      });
    }

    const keys = subscription.toJSON().keys;
    const postSubscription = () =>
      api.post('/push/subscribe', {
        endpoint: subscription.endpoint,
        keys: { p256dh: keys?.p256dh, auth: keys?.auth },
      });
    try {
      await postSubscription();
    } catch {
      // Retry once on network error before giving up until next mount.
      await postSubscription();
    }
    setSubscribed(true);
  }, []);

  useEffect(() => {
    if (started.current) return;
    const role = user?.role?.toUpperCase();
    if (!role || !PUSH_ROLES.has(role)) return;
    started.current = true;
    register(true).catch((err) => {
      setError(err instanceof Error ? err.message : 'Push registration failed.');
    });
  }, [user?.role, register]);

  // Manual re-prompt path for a future UI toggle when the auto-prompt was denied.
  const requestPermission = useCallback(async () => {
    await register(true).catch((err) => {
      setError(err instanceof Error ? err.message : 'Push registration failed.');
    });
  }, [register]);

  return { supported, permission, subscribed, error, requestPermission };
}
