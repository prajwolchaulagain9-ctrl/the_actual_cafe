'use client';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, ChefHat, ClipboardList, DollarSign, LayoutDashboard, LayoutGrid, LogOut, Menu, X } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';
import api from '@/lib/api';
import { io, Socket } from 'socket.io-client';
import { listNotifications, markNotificationRead, type NotificationResponse } from '@/lib/services/notificationService';

type StaffAlert = NotificationResponse & { ts: number };

export default function StaffLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useAuthStore();
  const socketRef = useRef<Socket | null>(null);
  const [alerts, setAlerts] = useState<StaffAlert[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const role = user?.role;

  const canUseService = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'STAFF', 'WAITER', 'CASHIER'].includes(role);
  const canUseKitchen = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'STAFF', 'KITCHEN_STAFF'].includes(role);
  const canUseCashier = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'STAFF', 'CASHIER'].includes(role);

  const navItems = [
    ...(canUseService ? [{ label: 'Dashboard', icon: LayoutDashboard, path: '/staff/dashboard' }] : []),
    ...(canUseService ? [{ label: 'POS', icon: LayoutGrid, path: '/staff/pos' }] : []),
    ...(canUseKitchen ? [{ label: 'Kitchen', icon: ChefHat, path: '/staff/kitchen' }] : []),
    ...(canUseCashier ? [{ label: 'Cashier', icon: DollarSign, path: '/staff/cashier' }] : []),
    ...(canUseService ? [{ label: 'Orders', icon: ClipboardList, path: '/staff/orders' }] : []),
  ];

  const alertNavLabel = canUseService ? 'Orders' : 'Kitchen';

  const handleLogout = () => {
    socketRef.current?.disconnect();
    const r = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    logout();
    router.push(logoutRouteForRole(r, cafeLoginToken));
  };

  const handleNavClick = (path: string) => {
    router.push(path);
    setMobileOpen(false);
  };

  useEffect(() => {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL ||
      (typeof window !== 'undefined' && window.location.protocol === 'https:'
        ? window.location.origin
        : 'http://localhost:8000');

    let cancelled = false;

    const pushAlert = (data: NotificationResponse) => {
      setAlerts((prev) => [{ ...data, ts: Date.now() }, ...prev.filter((a) => a.id !== data.id).slice(0, 4)]);
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
      } catch { /* audio not available */ }
    };

    // Fetch JWT via the proxied API endpoint so the cookie is sent through the
    // same-origin channel. This token is then passed in the socket auth option,
    // which works even when the WebSocket connects to a different backend domain.
    api.get('/auth/me/socket-token')
      .then(({ data }) => {
        if (cancelled) return;
        const socket = io(socketUrl, {
          path: '/socket.io',
          transports: ['websocket'],
          withCredentials: true,
          reconnectionAttempts: 5,
          auth: { token: data.token as string },
        });
        socket.on('notification:new', pushAlert);
        socket.on('waiter:call', (payload: { order_id: string; message: string }) => {
          setAlerts((prev) => [{
            id: `${payload.order_id}-${Date.now()}`,
            order_id: payload.order_id,
            recipient_role: 'waiter',
            recipient_user_id: null,
            guest_session_id: null,
            event_type: 'waiter.called',
            title: 'Waiter requested',
            message: payload.message,
            read_at: null,
            created_at: new Date().toISOString(),
            ts: Date.now(),
          }, ...prev.slice(0, 4)]);
        });
        socketRef.current = socket;
      })
      .catch(() => {
        // Token fetch failed — fall back to cookie-based auth
        if (cancelled) return;
        const socket = io(socketUrl, {
          path: '/socket.io',
          transports: ['websocket'],
          withCredentials: true,
          reconnectionAttempts: 5,
        });
        socket.on('notification:new', pushAlert);
        socketRef.current = socket;
      });

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
    };
  }, []);

  useEffect(() => {
    listNotifications({ unread_only: true, limit: 20 })
      .then((rows) => setAlerts(rows.map((row) => ({ ...row, ts: Date.parse(row.created_at) || Date.now() }))))
      .catch(() => undefined);
  }, []);

  const dismissAlert = (alert: StaffAlert) => {
    setAlerts((prev) => prev.filter((a) => a.ts !== alert.ts));
    if (alert.id.length === 36) {
      markNotificationRead(alert.id).catch(() => undefined);
    }
  };

  const avatarLetter = user?.name ? user.name.charAt(0).toUpperCase() : 'S';

  const Logo = () => (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 bg-saffron rounded-xl flex items-center justify-center shrink-0">
        <ChefHat size={18} className="text-white" />
      </div>
      <div className="flex flex-col leading-tight">
        <span className="font-fraunces font-bold text-ink text-base leading-none">SwadSync</span>
        <span className="text-[11px] text-saffron font-semibold uppercase tracking-widest leading-none mt-0.5">Staff Portal</span>
      </div>
    </div>
  );

  const NavLinks = () => (
    <>
      <nav className="flex-1 py-4 px-3 flex flex-col gap-0.5 overflow-auto">
        {navItems.map((item) => (
          <button
            key={item.label}
            onClick={() => handleNavClick(item.path)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-sm font-semibold w-full text-left ${
              pathname.includes(item.path)
                ? 'bg-saffron text-white shadow-sm'
                : 'text-ink-soft hover:bg-paper-dark hover:text-ink'
            }`}
          >
            <item.icon size={16} className="shrink-0" />
            {item.label}
            {alerts.length > 0 && item.label === alertNavLabel && (
              <span className="ml-auto flex w-5 h-5 bg-crimson rounded-full text-white text-[10px] font-bold items-center justify-center">
                {alerts.length}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="p-3 border-t border-border shrink-0 flex flex-col gap-2">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-paper-dark">
          <div className="w-8 h-8 bg-saffron rounded-full flex items-center justify-center shrink-0">
            <span className="text-white text-sm font-bold">{avatarLetter}</span>
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-ink text-sm font-semibold truncate leading-none">{user?.name ?? 'Staff'}</span>
            <span className="text-[11px] text-saffron font-semibold uppercase tracking-widest leading-none mt-0.5">{user?.role?.toLowerCase() ?? 'staff'}</span>
          </div>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-crimson hover:bg-crimson-light w-full text-sm font-semibold transition-all duration-200">
          <LogOut size={16} className="shrink-0" /> Logout
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full bg-paper flex font-jakarta">
      {/* Desktop sidebar */}
      <aside className="w-64 bg-paper border-r border-border hidden md:flex flex-col shrink-0 h-screen sticky top-0 z-40">
        <div className="flex items-center px-5 py-4 border-b border-border shrink-0 bg-gradient-to-r from-saffron-light to-paper">
          <Logo />
        </div>
        <NavLinks />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 bg-overlay z-50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      {/* Mobile drawer */}
      <div className={`md:hidden fixed top-0 left-0 h-full w-72 bg-paper z-[60] flex flex-col shadow-2xl transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border shrink-0 bg-gradient-to-r from-saffron-light to-paper">
          <Logo />
          <button onClick={() => setMobileOpen(false)} className="p-2 text-ink-soft hover:text-ink rounded-xl hover:bg-paper-dark" aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <NavLinks />
      </div>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative pb-20 md:pb-0">
        {/* Mobile top bar */}
        <div className="md:hidden h-14 border-b border-border bg-gradient-to-r from-saffron-light to-paper flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="p-2 -ml-1 text-ink rounded-xl hover:bg-paper-dark" aria-label="Open navigation">
              <Menu size={22} />
            </button>
            <Logo />
          </div>
          <div className="flex items-center gap-1">
            {alerts.length > 0 && (
              <button
                onClick={() => router.push(canUseService ? '/staff/orders' : '/staff/kitchen')}
                className="relative p-2 text-saffron hover:bg-paper-dark rounded-xl"
                aria-label="View alerts"
              >
                <Bell size={20} />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-crimson rounded-full" />
              </button>
            )}
            <button onClick={handleLogout} className="p-2 text-crimson hover:bg-crimson-light rounded-xl" aria-label="Logout">
              <LogOut size={20} />
            </button>
          </div>
        </div>

        {/* Desktop alert bars */}
        {alerts.length > 0 && (
          <div className="hidden md:block">
            {alerts.slice(0, 2).map((alert) => (
              <div key={alert.ts} className="bg-turmeric-light border-b border-turmeric/40 px-6 py-2.5 flex items-center gap-3">
                <Bell size={16} className="text-turmeric shrink-0" />
                <p className="text-sm font-semibold text-ink flex-1">{alert.message}</p>
                <button onClick={() => dismissAlert(alert)} className="text-ink-soft hover:text-ink p-1 rounded-lg hover:bg-paper-dark">
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        {children}
      </main>

      {/* Mobile bottom nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-paper border-t border-border flex items-center justify-around h-16 z-50 shadow-bottom-bar">
        {navItems.map((item) => (
          <button
            key={item.label}
            onClick={() => router.push(item.path)}
            className={`relative flex flex-col items-center justify-center w-full h-full gap-1 transition-colors ${
              pathname.includes(item.path) ? 'text-saffron' : 'text-ink-soft'
            }`}
          >
            <item.icon size={20} />
            <span className="text-[10px] font-medium">{item.label}</span>
            {alerts.length > 0 && item.label === alertNavLabel && (
              <span className="absolute top-1.5 right-[22%] w-2 h-2 bg-crimson rounded-full" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
