'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, Loader2, Volume2 } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import api from '@/lib/api';
import {
  acknowledgeNotification,
  escalateNotification,
  listNotifications,
  markNotificationDelivered,
  type NotificationResponse,
} from '@/lib/services/notificationService';
import { useAuthStore } from '@/store/authStore';
import { usePushRegistration } from '@/lib/hooks/usePushRegistration';

// Roles that manage a cafe but are NOT the ones responsible for taking a real-time
// service alert. When these roles happen to browse the staff portal (e.g. an owner
// clicks "Back to Dashboard → Orders" to spectate), the provider must not beep or
// show the blocking acknowledge modal — those alerts are meant for waiters and
// kitchen staff on the floor. Badge counts and header banners still render since
// they live in the layout and read `pendingCount`, which stays 0 for these roles.
const SILENT_ROLES = new Set(['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'BRANCH_ADMIN']);

type StaffAlert = NotificationResponse & { ts: number };

type StaffNotificationContextValue = {
  alerts: StaffAlert[];
  pendingCount: number;
  acknowledge: (notification: StaffAlert) => Promise<void>;
  dismiss: (notification: StaffAlert) => void;
};

const StaffNotificationContext = createContext<StaffNotificationContextValue | null>(null);

function socketUrl() {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) return process.env.NEXT_PUBLIC_SOCKET_URL;
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:3000';
}

function isPersistedNotification(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

function playAlertSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const gain = ctx.createGain();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.28, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.72);
  } catch {
    // Browsers may block audio until the first user gesture.
  }
}

export function StaffNotificationProvider({ children }: { children: ReactNode }) {
  const socketRef = useRef<Socket | null>(null);
  const escalationTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const [alerts, setAlerts] = useState<StaffAlert[]>([]);
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);
  const { user } = useAuthStore();

  // Cafe-manager roles visiting the staff portal should not receive audible alerts
  // or the blocking acknowledge modal — those are for floor staff only.
  const isSilentRole = SILENT_ROLES.has(user?.role?.toUpperCase() ?? '');

  // Register for OS-level Web Push notifications. The hook self-gates on role
  // (WAITER / KITCHEN_STAFF / STAFF only), so managers never see the prompt.
  usePushRegistration();

  const upsertAlert = useCallback((notification: NotificationResponse, options?: { silent?: boolean }) => {
    if (notification.acknowledged_at || notification.status === 'acknowledged') return;
    const alert = { ...notification, ts: Date.now() };
    setAlerts((prev) => [alert, ...prev.filter((item) => item.id !== notification.id)].slice(0, 20));
    window.dispatchEvent(new CustomEvent('staff-notification', { detail: notification }));

    if (isPersistedNotification(notification.id)) {
      markNotificationDelivered(notification.id).catch(() => undefined);
      if (!escalationTimers.current.has(notification.id)) {
        const timer = setTimeout(() => {
          escalationTimers.current.delete(notification.id);
          setAlerts((current) => {
            const existing = current.find((item) => item.id === notification.id);
            if (!existing || existing.acknowledged_at || existing.status === 'acknowledged') return current;
            escalateNotification(notification.id)
              .then((updated) => {
                upsertAlert(updated);
                if (!isSilentRole) playAlertSound();
              })
              .catch(() => undefined);
            return current.map((item) => (item.id === notification.id ? { ...item, escalated: true } : item));
          });
        }, 20_000);
        escalationTimers.current.set(notification.id, timer);
      }
    }

    if (!options?.silent && !isSilentRole) playAlertSound();
  }, [isSilentRole]);

  useEffect(() => {
    listNotifications({ unread_only: true, limit: 20 })
      .then((rows) => rows.forEach((row) => upsertAlert(row, { silent: true })))
      .catch(() => undefined);
  }, [upsertAlert]);

  useEffect(() => {
    let cancelled = false;
    const timers = escalationTimers.current;

    const connect = (token?: string) => {
      if (cancelled) return;
      const socket = io(socketUrl(), {
        path: '/socket.io',
        transports: ['websocket'],
        withCredentials: true,
        reconnectionAttempts: 5,
        auth: token ? { token } : undefined,
      });

      socket.on('notification:new', (payload: NotificationResponse) => upsertAlert(payload));
      socket.on('notification:escalated', (payload: NotificationResponse) => upsertAlert(payload));
      socket.on('notification:acknowledged', (payload: NotificationResponse) => {
        setAlerts((prev) => prev.filter((item) => item.id !== payload.id));
        const timer = escalationTimers.current.get(payload.id);
        if (timer) clearTimeout(timer);
        escalationTimers.current.delete(payload.id);
      });
      socket.on('order:created', (payload: NotificationResponse) => window.dispatchEvent(new CustomEvent('staff-order-event', { detail: payload })));
      socket.on('order:ready', (payload: NotificationResponse) => window.dispatchEvent(new CustomEvent('staff-order-event', { detail: payload })));
      // Direct assignment event — sent only to the randomly selected waiter's personal room
      socket.on('order:assigned', (payload: Record<string, unknown>) => {
        window.dispatchEvent(new CustomEvent('order-assigned', { detail: payload }));
        window.dispatchEvent(new CustomEvent('staff-order-event', { detail: payload }));
        if (!isSilentRole) playAlertSound();
      });
      socketRef.current = socket;
    };

    api.get('/auth/me/socket-token')
      .then(({ data }) => connect(data.token as string))
      .catch(() => connect());

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, [upsertAlert, isSilentRole]);

  const dismiss = useCallback((notification: StaffAlert) => {
    setAlerts((prev) => prev.filter((item) => item.id !== notification.id));
  }, []);

  const acknowledge = useCallback(async (notification: StaffAlert) => {
    if (!isPersistedNotification(notification.id)) {
      dismiss(notification);
      return;
    }
    setAcknowledgingId(notification.id);
    try {
      const updated = await acknowledgeNotification(notification.id);
      const timer = escalationTimers.current.get(notification.id);
      if (timer) clearTimeout(timer);
      escalationTimers.current.delete(notification.id);
      setAlerts((prev) => prev.filter((item) => item.id !== updated.id));
      window.dispatchEvent(new CustomEvent('staff-notification-acknowledged', { detail: updated }));
    } finally {
      setAcknowledgingId(null);
    }
  }, [dismiss]);

  const currentAlert = alerts[0] ?? null;
  const value = useMemo(() => ({ alerts, pendingCount: alerts.length, acknowledge, dismiss }), [alerts, acknowledge, dismiss]);

  return (
    <StaffNotificationContext.Provider value={value}>
      {children}
      {currentAlert && !isSilentRole && (
        <div className="fixed inset-0 z-[100] bg-overlay/70 backdrop-blur-sm flex items-center justify-center px-4" role="alertdialog" aria-modal="true">
          <div className="w-full max-w-md bg-paper border border-border shadow-2xl rounded-2xl overflow-hidden">
            <div className="bg-crimson text-white px-5 py-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                {currentAlert.escalated ? <AlertTriangle size={22} /> : <Bell size={22} />}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-widest text-white/80">
                  {currentAlert.escalated ? 'Escalated alert' : 'Staff alert'}
                </p>
                <h2 className="font-fraunces text-xl font-bold leading-tight truncate">{currentAlert.title}</h2>
              </div>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <p className="text-base font-semibold text-ink leading-relaxed">{currentAlert.message}</p>
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-soft bg-paper-dark rounded-xl px-3 py-2">
                <Volume2 size={14} className="text-saffron" />
                Acknowledge to confirm staff has received this notification.
              </div>
              <button
                onClick={() => acknowledge(currentAlert)}
                disabled={acknowledgingId === currentAlert.id}
                className="h-12 bg-forest hover:bg-forest-dark text-white rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {acknowledgingId === currentAlert.id ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                Accept / Acknowledge
              </button>
            </div>
          </div>
        </div>
      )}
    </StaffNotificationContext.Provider>
  );
}

export function useStaffNotifications() {
  const ctx = useContext(StaffNotificationContext);
  if (!ctx) throw new Error('useStaffNotifications must be used within StaffNotificationProvider');
  return ctx;
}


