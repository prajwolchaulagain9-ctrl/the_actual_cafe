'use client';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, ClipboardList, LayoutDashboard, LayoutGrid, ChefHat, LogOut, X, DollarSign } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';
import { io, Socket } from 'socket.io-client';
import { listNotifications, markNotificationRead, type NotificationResponse } from '@/lib/services/notificationService';

type StaffAlert = NotificationResponse & { ts: number };

export default function StaffLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useAuthStore();
  const socketRef = useRef<Socket | null>(null);
  const [alerts, setAlerts] = useState<StaffAlert[]>([]);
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

  const handleLogout = () => {
    socketRef.current?.disconnect();
    const role = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    logout();
    router.push(logoutRouteForRole(role, cafeLoginToken));
  };

  useEffect(() => {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:8000';

    // access_token is httpOnly — we cannot read it via document.cookie.
    // Instead connect with withCredentials:true so the browser sends all cookies
    // during the WebSocket upgrade; the server extracts access_token from the header.
    const socket = io(socketUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      withCredentials: true,
      reconnectionAttempts: 5,
    });

    const pushAlert = (data: NotificationResponse) => {
      setAlerts((prev) => [{ ...data, ts: Date.now() }, ...prev.filter((alert) => alert.id !== data.id).slice(0, 4)]);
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

    socket.on('notification:new', pushAlert);
    socket.on('waiter:call', (data: { order_id: string; message: string }) => {
      setAlerts((prev) => [{
        id: `${data.order_id}-${Date.now()}`,
        order_id: data.order_id,
        recipient_role: 'waiter',
        recipient_user_id: null,
        guest_session_id: null,
        event_type: 'waiter.called',
        title: 'Waiter requested',
        message: data.message,
        read_at: null,
        created_at: new Date().toISOString(),
        ts: Date.now(),
      }, ...prev.slice(0, 4)]);
    });

    socketRef.current = socket;
    return () => { socket.disconnect(); };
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

  return (
    <div className="min-h-screen w-full bg-paper flex flex-col md:flex-row font-sora">
      <aside className="w-64 bg-white border-r border-border shrink-0 h-screen sticky top-0 hidden md:flex flex-col z-40">
        <div className="h-20 flex items-center px-6 border-b border-border shrink-0">
          <div className="w-8 h-8 rounded bg-saffron flex items-center justify-center font-bold text-white text-xs mr-3">SS</div>
          <div>
            <p className="font-bold text-ink text-sm">Swad-Sync</p>
            <p className="text-ink-soft text-xs">Staff Portal</p>
          </div>
        </div>
        <nav className="flex-1 py-6 px-4 flex flex-col gap-1 overflow-auto">
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={() => router.push(item.path)}
              className={`flex items-center gap-3 p-3 rounded-lg transition-colors text-sm font-semibold w-full text-left ${
                pathname.includes(item.path) ? 'bg-saffron text-white' : 'text-ink-soft hover:bg-paper-dark hover:text-ink'
              }`}
            >
              <item.icon size={18} />
              {item.label}
              {alerts.length > 0 && item.label === (canUseService ? 'Orders' : 'Kitchen') && (
                <span className="ml-auto flex w-5 h-5 bg-crimson rounded-full text-white text-[10px] font-bold items-center justify-center">
                  {alerts.length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-border shrink-0">
          <button onClick={handleLogout} className="flex items-center gap-3 p-3 rounded-lg text-crimson hover:bg-crimson-light w-full text-sm font-semibold transition-colors">
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative pb-20 md:pb-0">
        <div className="md:hidden h-16 border-b border-border bg-white flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-saffron flex items-center justify-center font-bold text-white text-xs">SS</div>
            <div>
              <p className="font-bold text-ink text-sm">Staff Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {alerts.length > 0 && (
              <button
                onClick={() => router.push(canUseService ? '/staff/orders' : '/staff/kitchen')}
                className="relative p-2 text-saffron"
              >
                <Bell size={20} />
                <span className="absolute top-1 right-1 w-2 h-2 bg-crimson rounded-full" />
              </button>
            )}
            <button onClick={handleLogout} className="p-2 text-ink-soft hover:text-ink">
              <LogOut size={20} />
            </button>
          </div>
        </div>
        {/* Waiter alert bar (desktop) */}
        {alerts.length > 0 && (
          <div className="hidden md:block">
            {alerts.slice(0, 2).map((alert) => (
              <div key={alert.ts} className="bg-turmeric-light border-b border-turmeric/40 px-6 py-2.5 flex items-center gap-3">
                <Bell size={16} className="text-turmeric shrink-0" />
                <p className="text-sm font-semibold text-ink flex-1">{alert.message}</p>
                <button onClick={() => dismissAlert(alert)} className="text-ink-soft hover:text-ink">
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
        {children}
      </main>

      {/* Mobile bottom nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-border flex items-center justify-around h-16 pb-safe z-50 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        {navItems.map((item) => (
          <button
            key={item.label}
            onClick={() => router.push(item.path)}
            className={`relative flex flex-col items-center justify-center w-full h-full gap-1 ${
              pathname.includes(item.path) ? 'text-saffron' : 'text-ink-soft'
            }`}
          >
            <item.icon size={22} className={pathname.includes(item.path) ? 'text-saffron' : 'text-ink-soft'} />
            <span className="text-[10px] font-medium">{item.label}</span>
            {alerts.length > 0 && item.label === (canUseService ? 'Orders' : 'Kitchen') && (
              <span className="absolute top-1.5 right-[22%] w-2 h-2 bg-crimson rounded-full" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}


