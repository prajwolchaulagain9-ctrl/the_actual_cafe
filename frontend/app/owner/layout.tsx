'use client';

import { ReactNode, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, Gift, LayoutDashboard, MessageSquare, Package, QrCode, FileText, LogOut, Ticket, Flame, Users, UserCog, Menu, X } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';

export default function OwnerLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/owner/dashboard' },
    { label: 'Menu', icon: FileText, path: '/owner/menu' },
    { label: 'Tables & QR', icon: QrCode, path: '/owner/tables' },
    { label: 'Cafe Profile', icon: Building2, path: '/owner/cafes' },
    { label: 'Coupons', icon: Ticket, path: '/owner/coupons' },
    { label: 'Streaks', icon: Flame, path: '/owner/streaks' },
    { label: 'Loyalty', icon: Gift, path: '/owner/loyalty' },
    { label: 'Reviews', icon: MessageSquare, path: '/owner/reviews' },
    { label: 'Inventory', icon: Package, path: '/owner/inventory' },
    { label: 'Customers', icon: Users, path: '/owner/customers' },
    { label: 'Staff', icon: UserCog, path: '/owner/staff' },
  ];

  const handleLogout = () => { const role = user?.role; const cafeLoginToken = useAuthStore.getState().cafeLoginToken; logout(); router.push(logoutRouteForRole(role, cafeLoginToken)); };

  const handleNavClick = (path: string) => {
    router.push(path);
    setMobileOpen(false);
  };

  const NavLinks = () => (
    <>
      <nav className="flex-1 py-6 px-4 flex flex-col gap-1 overflow-auto">
        {navItems.map((item) => (
          <button
            key={item.label}
            onClick={() => handleNavClick(item.path)}
            className={`flex items-center gap-3 p-3 rounded-lg transition-colors text-sm font-semibold w-full text-left ${
              pathname.includes(item.path) ? 'bg-saffron text-white' : 'text-ink-soft hover:bg-paper-dark hover:text-ink'
            }`}
          >
            <item.icon size={18} />
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-border shrink-0">
        <button onClick={handleLogout} className="flex items-center gap-3 p-3 rounded-lg text-crimson hover:bg-red-50 w-full text-sm font-semibold transition-colors">
          <LogOut size={18} /> Logout
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full bg-paper flex font-jakarta">
      {/* Desktop sidebar */}
      <aside className="w-64 bg-white border-r border-border hidden md:flex flex-col shrink-0 h-screen sticky top-0 z-40">
        <div className="h-20 flex items-center px-6 border-b border-border shrink-0">
          <div className="w-8 h-8 bg-saffron rounded flex items-center justify-center font-bold text-white mr-3">CP</div>
          <h1 className="font-bold text-lg text-ink">Owner Portal</h1>
        </div>
        <NavLinks />
      </aside>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile slide-in drawer */}
      <div
        className={`md:hidden fixed top-0 left-0 h-full w-72 bg-white z-[60] flex flex-col shadow-2xl transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-saffron rounded flex items-center justify-center font-bold text-white text-sm">CP</div>
            <span className="font-bold text-ink">Owner Portal</span>
          </div>
          <button onClick={() => setMobileOpen(false)} className="p-2 text-ink-soft hover:text-ink rounded-lg" aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <NavLinks />
      </div>

      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
        {/* Mobile top bar */}
        <div className="md:hidden h-16 border-b border-border bg-white flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="p-2 -ml-1 text-ink rounded-lg hover:bg-paper-dark transition-colors"
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-saffron rounded flex items-center justify-center font-bold text-white text-sm">CP</div>
              <h1 className="font-bold text-ink">Owner Portal</h1>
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


