'use client';
import { ReactNode, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, Flame, Gift, LayoutDashboard, MessageSquare, LogOut, Menu, Package, QrCode, Ticket, Users, X, UserCog } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/admin/dashboard' },
    { label: 'Menu', icon: Package, path: '/admin/menu' },
    { label: 'Tables & QR', icon: QrCode, path: '/admin/tables' },
    { label: 'Cafe Profile', icon: Building2, path: '/admin/cafes' },
    { label: 'Coupons', icon: Ticket, path: '/admin/coupons' },
    { label: 'Streaks', icon: Flame, path: '/admin/streaks' },
    { label: 'Loyalty', icon: Gift, path: '/admin/loyalty' },
    { label: 'Reviews', icon: MessageSquare, path: '/admin/reviews' },
    { label: 'Customers', icon: Users, path: '/admin/customers' },
    { label: 'Staff', icon: UserCog, path: '/admin/staff' },
  ];

  const handleNavClick = (path: string) => {
    router.push(path);
    setMobileNavOpen(false);
  };

  const handleLogout = () => {
    const role = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    logout();
    router.push(logoutRouteForRole(role, cafeLoginToken));
  };

  return (
    <div className="min-h-screen w-full bg-paper flex font-jakarta">
      {/* ── Desktop sidebar ─────────────────────────────────────── */}
      <div className="w-64 bg-white border-r border-border hidden md:flex flex-col shrink-0 h-screen sticky top-0 z-40">
        <div className="h-20 flex items-center px-6 border-b border-border shrink-0">
          <div className="w-8 h-8 bg-saffron rounded flex items-center justify-center font-bold text-white mr-3">CP</div>
          <h1 className="font-bold text-lg text-ink">Admin Portal</h1>
        </div>
        <div className="flex-1 py-6 px-4 flex flex-col gap-1 overflow-auto">
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={() => router.push(item.path)}
              className={`flex items-center gap-3 p-3 rounded-xl transition-colors text-sm font-semibold ${
                pathname.includes(item.path) ? 'bg-saffron text-white' : 'text-ink-soft hover:bg-paper-dark'
              }`}
            >
              <item.icon size={20} />
              {item.label}
            </button>
          ))}
        </div>
        <div className="p-4 border-t border-border shrink-0">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 p-3 rounded-xl text-crimson hover:bg-crimson-light w-full text-sm font-semibold transition-colors"
          >
            <LogOut size={20} />
            Logout
          </button>
        </div>
      </div>

      {/* ── Mobile: backdrop overlay ─────────────────────────────── */}
      {mobileNavOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Mobile: slide-in drawer ──────────────────────────────── */}
      <div
        className={`md:hidden fixed top-0 left-0 h-full w-72 bg-white z-[60] flex flex-col shadow-2xl transition-transform duration-300 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Navigation menu"
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-saffron rounded flex items-center justify-center font-bold text-white">CP</div>
            <span className="font-bold text-lg text-ink">Admin Portal</span>
          </div>
          <button
            onClick={() => setMobileNavOpen(false)}
            className="p-2 text-ink-soft hover:text-ink rounded-lg transition-colors"
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 py-4 px-3 flex flex-col gap-1 overflow-auto">
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={() => handleNavClick(item.path)}
              className={`flex items-center gap-3 p-3 rounded-xl transition-colors text-sm font-semibold w-full text-left ${
                pathname.includes(item.path) ? 'bg-saffron text-white' : 'text-ink-soft hover:bg-paper-dark'
              }`}
            >
              <item.icon size={20} />
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-4 border-t border-border shrink-0">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 p-3 rounded-xl text-crimson hover:bg-crimson-light w-full text-sm font-semibold transition-colors"
          >
            <LogOut size={20} />
            Logout
          </button>
        </div>
      </div>

      {/* ── Main content ─────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
        {/* Mobile top bar */}
        <div className="md:hidden h-16 border-b border-border bg-white flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="p-2 -ml-1 text-ink rounded-lg hover:bg-paper-dark transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu size={22} />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-saffron rounded flex items-center justify-center font-bold text-white">CP</div>
              <h1 className="font-bold text-lg text-ink">Admin Portal</h1>
            </div>
          </div>
          <button onClick={handleLogout} aria-label="Logout">
            <LogOut size={20} className="text-crimson" />
          </button>
        </div>

        {children}
      </main>
    </div>
  );
}


