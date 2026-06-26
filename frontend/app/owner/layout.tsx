'use client';

import { ReactNode, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Coffee, Building2, Gift, LayoutDashboard, MessageSquare, Package, QrCode, FileText, LogOut, Ticket, Flame, Users, UserCog, Menu, X } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';

const navSections = [
  {
    label: 'Operations',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/owner/dashboard' },
      { label: 'Menu', icon: FileText, path: '/owner/menu' },
      { label: 'Tables & QR', icon: QrCode, path: '/owner/tables' },
      { label: 'Inventory', icon: Package, path: '/owner/inventory' },
    ],
  },
  {
    label: 'Guests',
    items: [
      { label: 'Customers', icon: Users, path: '/owner/customers' },
      { label: 'Reviews', icon: MessageSquare, path: '/owner/reviews' },
      { label: 'Loyalty', icon: Gift, path: '/owner/loyalty' },
      { label: 'Streaks', icon: Flame, path: '/owner/streaks' },
      { label: 'Coupons', icon: Ticket, path: '/owner/coupons' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Cafe Profile', icon: Building2, path: '/owner/cafes' },
      { label: 'Staff', icon: UserCog, path: '/owner/staff' },
    ],
  },
];

export default function OwnerLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    const role = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    logout();
    router.push(logoutRouteForRole(role, cafeLoginToken));
  };

  const handleNavClick = (path: string) => {
    router.push(path);
    setMobileOpen(false);
  };

  const avatarLetter = user?.name ? user.name.charAt(0).toUpperCase() : 'O';

  const Logo = () => (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 bg-saffron rounded-xl flex items-center justify-center shrink-0">
        <Coffee size={18} className="text-white" />
      </div>
      <div className="flex flex-col leading-tight">
        <span className="font-fraunces font-bold text-ink text-base leading-none">SwadSync</span>
        <span className="text-[11px] text-saffron font-semibold uppercase tracking-widest leading-none mt-0.5">Owner Portal</span>
      </div>
    </div>
  );

  const NavLinks = () => (
    <>
      <nav className="flex-1 py-4 px-3 flex flex-col gap-4 overflow-auto">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 px-3 mb-1.5">
              {section.label}
            </p>
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => (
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
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3 border-t border-border shrink-0 flex flex-col gap-2">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-paper-dark">
          <div className="w-8 h-8 bg-saffron rounded-full flex items-center justify-center shrink-0">
            <span className="text-white text-sm font-bold">{avatarLetter}</span>
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-ink text-sm font-semibold truncate leading-none">{user?.name ?? 'Owner'}</span>
            <span className="text-[11px] text-saffron font-semibold uppercase tracking-widest leading-none mt-0.5">{user?.role ?? 'owner'}</span>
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
      <aside className="w-64 bg-white border-r border-border hidden md:flex flex-col shrink-0 h-screen sticky top-0 z-40">
        <div className="flex items-center px-5 py-4 border-b border-border shrink-0 bg-gradient-to-r from-saffron-light to-paper">
          <Logo />
        </div>
        <NavLinks />
      </aside>

      {mobileOpen && <div className="md:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />}

      <div className={`md:hidden fixed top-0 left-0 h-full w-72 bg-white z-[60] flex flex-col shadow-2xl transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border shrink-0 bg-gradient-to-r from-saffron-light to-paper">
          <Logo />
          <button onClick={() => setMobileOpen(false)} className="p-2 text-ink-soft hover:text-ink rounded-xl hover:bg-paper-dark" aria-label="Close menu"><X size={20} /></button>
        </div>
        <NavLinks />
      </div>

      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
        <div className="md:hidden h-14 border-b border-border bg-gradient-to-r from-saffron-light to-paper flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="p-2 -ml-1 text-ink rounded-xl hover:bg-paper-dark" aria-label="Open navigation"><Menu size={22} /></button>
            <Logo />
          </div>
          <button onClick={handleLogout} className="p-2 text-crimson hover:bg-crimson-light rounded-xl" aria-label="Logout"><LogOut size={20} /></button>
        </div>
        {children}
      </main>
    </div>
  );
}
