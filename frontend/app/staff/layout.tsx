'use client';
import { ReactNode, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, Bell, ChefHat, ClipboardList, DollarSign, LayoutDashboard, LayoutGrid, LogOut, Menu, Search, X } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { dashboardRouteForRole, logoutRouteForRole } from '@/lib/routes';
import { StaffNotificationProvider, useStaffNotifications } from '@/components/staff/StaffNotificationProvider';


export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <StaffNotificationProvider>
      <StaffLayoutShell>{children}</StaffLayoutShell>
    </StaffNotificationProvider>
  );
}

function StaffLayoutShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useAuthStore();
  const { alerts, pendingCount, dismiss } = useStaffNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);
  const role = user?.role?.toUpperCase();

  const canUseService = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'BRANCH_ADMIN', 'STAFF', 'WAITER'].includes(role);
  const canUseKitchen = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'BRANCH_ADMIN', 'STAFF', 'KITCHEN_STAFF'].includes(role);
  const adminDashboardPath = role && ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'BRANCH_ADMIN'].includes(role)
    ? dashboardRouteForRole(role)
    : null;

  const navItems = [
    ...(canUseService ? [{ label: 'Dashboard', icon: LayoutDashboard, path: '/staff/dashboard' }] : []),
    ...(canUseService ? [{ label: 'POS',       icon: LayoutGrid,      path: '/staff/pos' }] : []),
    ...(canUseKitchen ? [{ label: 'Kitchen',   icon: ChefHat,         path: '/staff/kitchen' }] : []),
    ...(canUseService ? [{ label: 'Orders',    icon: ClipboardList,   path: '/staff/orders' }] : []),
    ...(canUseService ? [{ label: 'Track',     icon: Search,          path: '/staff/track' }] : []),
    ...(canUseService ? [{ label: 'Cashier',   icon: DollarSign,      path: '/staff/cashier' }] : []),
  ];

  const alertNavLabel = canUseService ? 'Orders' : 'Kitchen';

  const handleLogout = () => {
    const r = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    logout();
    router.push(logoutRouteForRole(r, cafeLoginToken));
  };

  const handleNavClick = (path: string) => {
    router.push(path);
    setMobileOpen(false);
  };

  const avatarLetter = user?.name ? user.name.charAt(0).toUpperCase() : 'S';

  const Logo = () => (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 bg-saffron rounded-xl flex items-center justify-center shrink-0">
        <ChefHat size={18} className="text-white" />
      </div>
      <div className="flex flex-col leading-tight">
        <span className="font-fraunces font-bold text-ink text-base leading-none">Swad Link</span>
        <span className="text-[11px] text-saffron font-semibold uppercase tracking-widest leading-none mt-0.5">Staff Portal</span>
      </div>
    </div>
  );

  const NavLinks = () => (
    <>
      {adminDashboardPath && (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => handleNavClick(adminDashboardPath)}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-border px-3 py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:border-saffron/40 hover:bg-saffron-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron"
          >
            <ArrowLeft size={16} className="shrink-0 text-saffron" />
            Back to Dashboard
          </button>
        </div>
      )}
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
            {pendingCount > 0 && item.label === alertNavLabel && (
              <span className="ml-auto flex w-5 h-5 bg-crimson rounded-full text-white text-[10px] font-bold items-center justify-center">
                {Math.min(pendingCount, 9)}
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
      <aside className="w-64 bg-paper border-r border-border hidden md:flex flex-col shrink-0 h-screen sticky top-0 z-40">
        <div className="flex items-center px-5 py-4 border-b border-border shrink-0 bg-gradient-to-r from-saffron-light to-paper">
          <Logo />
        </div>
        <NavLinks />
      </aside>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 bg-overlay z-50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <div className={`md:hidden fixed top-0 left-0 h-full w-72 bg-paper z-[60] flex flex-col shadow-2xl transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border shrink-0 bg-gradient-to-r from-saffron-light to-paper">
          <Logo />
          <button onClick={() => setMobileOpen(false)} className="p-2 text-ink-soft hover:text-ink rounded-xl hover:bg-paper-dark" aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <NavLinks />
      </div>

      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative md:pb-0" style={{ paddingBottom: 'calc(64px + env(safe-area-inset-bottom))' }}>
        <div className="md:hidden h-14 border-b border-border bg-gradient-to-r from-saffron-light to-paper flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="p-2 -ml-1 text-ink rounded-xl hover:bg-paper-dark" aria-label="Open navigation">
              <Menu size={22} />
            </button>
            <Logo />
          </div>
          <div className="flex items-center gap-1">
            {pendingCount > 0 && (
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

        {pendingCount > 0 && alerts.slice(0, 2).map((alert) => (
          <div key={alert.id} className="bg-turmeric-light border-b border-turmeric/40 px-4 md:px-6 py-2.5 flex items-center gap-3">
            <Bell size={15} className="text-turmeric shrink-0" />
            <p className="text-sm font-semibold text-ink flex-1 truncate">{alert.message}</p>
            <button onClick={() => dismiss(alert)} className="text-ink-soft hover:text-ink p-1 rounded-lg hover:bg-paper-dark shrink-0" aria-label="Dismiss alert">
              <X size={15} />
            </button>
          </div>
        ))}

        {children}
      </main>

      <div
        className="md:hidden fixed bottom-0 left-0 right-0 bg-paper border-t border-border flex items-start justify-around z-50 shadow-bottom-bar"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)', minHeight: 56 }}
      >
        {navItems.map((item) => (
          <button
            key={item.label}
            onClick={() => router.push(item.path)}
            className={`relative flex flex-col items-center justify-center flex-1 pt-2 pb-1 gap-0.5 transition-colors min-w-0 ${
              pathname.includes(item.path) ? 'text-saffron' : 'text-ink-soft'
            }`}
          >
            <item.icon size={19} />
            <span className="text-[9px] font-semibold leading-none truncate max-w-full px-0.5">{item.label}</span>
            {pendingCount > 0 && item.label === alertNavLabel && (
              <span className="absolute top-1.5 right-[20%] w-2 h-2 bg-crimson rounded-full" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

