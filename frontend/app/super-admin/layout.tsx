'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity, BarChart3, Building2, LayoutDashboard,
  LogOut, Menu, Shield, Users, WalletCards, X,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';
import { getPlatformBadgeSummary, type PlatformSummaryBadge } from '@/lib/services/reportService';


export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [badges, setBadges] = useState<PlatformSummaryBadge | null>(null);

  useEffect(() => {
    getPlatformBadgeSummary().then(setBadges).catch(() => {});
  }, [pathname]);

  const navItems = [
    { label: 'Overview',      icon: LayoutDashboard, path: '/super-admin/dashboard' },
    { label: 'Cafes',         icon: Building2,        path: '/super-admin/cafes' },
    { label: 'Subscriptions', icon: WalletCards,      path: '/super-admin/subscriptions' },
    { label: 'Users',         icon: Users,            path: '/super-admin/users' },
    { label: 'Analytics',     icon: BarChart3,        path: '/super-admin/analytics' },
    { label: 'Activity',      icon: Activity,         path: '/super-admin/activity' },
  ];

  const handleLogout = () => {
    const role = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    logout();
    router.push(logoutRouteForRole(role, cafeLoginToken));
  };
  const handleNavClick = (path: string) => { router.push(path); setMobileOpen(false); };
  const avatarLetter = user?.name ? user.name.charAt(0).toUpperCase() : 'S';

  const SidebarContent = () => (
    <>
      {/* Brand header */}
      <div className="flex items-center px-5 py-4 border-b border-white/[0.08] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-saffron flex items-center justify-center shrink-0 shadow-sm">
            <Shield size={17} className="text-white" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-fraunces font-bold text-white text-base leading-none">Swad Link</span>
            <span className="text-[10px] text-saffron/80 font-bold uppercase tracking-widest leading-none mt-0.5">
              Operations
            </span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-3 flex flex-col gap-0.5 overflow-auto">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
          Navigation
        </p>
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.path);
          return (
            <button
              key={item.label}
              onClick={() => handleNavClick(item.path)}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-sm font-semibold w-full text-left overflow-hidden
                ${isActive
                  ? 'bg-white/[0.08] text-white'
                  : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                }`}
            >
              {/* Left active bar */}
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-saffron rounded-r-full" />
              )}
              <item.icon size={15} className="shrink-0" />
              {item.label}
              
              {item.label === 'Cafes' && badges?.pending_requests ? (
                <span className="ml-auto flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-saffron text-white text-[10px] font-bold">
                  {badges.pending_requests}
                </span>
              ) : null}
              {item.label === 'Subscriptions' && badges?.expired_cafes ? (
                <span className="ml-auto flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-crimson text-white text-[10px] font-bold">
                  {badges.expired_cafes}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Footer: user + logout */}
      <div className="p-3 border-t border-white/[0.08] shrink-0 flex flex-col gap-2">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.06]">
          <div className="w-8 h-8 bg-saffron rounded-full flex items-center justify-center shrink-0">
            <span className="text-white text-sm font-bold font-jakarta">{avatarLetter}</span>
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-white text-sm font-semibold truncate leading-none font-jakarta">
              {user?.name ?? 'Super Admin'}
            </span>
            <span className="text-[10px] text-white/50 font-bold uppercase tracking-widest leading-none mt-0.5">
              operations
            </span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-crimson hover:bg-crimson/10 w-full text-sm font-semibold transition-all duration-200"
        >
          <LogOut size={15} className="shrink-0" /> Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full bg-paper flex font-jakarta">

      {/* Desktop sidebar */}
      <aside className="w-60 bg-ink shrink-0 h-screen sticky top-0 hidden md:flex flex-col z-40">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute left-0 top-0 h-full w-64 bg-ink flex flex-col shadow-2xl">
            {/* Close button in header row */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-saffron flex items-center justify-center">
                  <Shield size={15} className="text-white" />
                </div>
                <span className="font-fraunces font-bold text-white text-sm">Swad Link</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 transition-colors"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
            {/* Nav items only (no brand re-render) */}
            <nav className="flex-1 py-4 px-3 flex flex-col gap-0.5 overflow-auto">
              <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
                Navigation
              </p>
              {navItems.map((item) => {
                const isActive = pathname.startsWith(item.path);
                return (
                  <button
                    key={item.label}
                    onClick={() => handleNavClick(item.path)}
                    className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-sm font-semibold w-full text-left overflow-hidden
                      ${isActive
                        ? 'bg-white/[0.08] text-white'
                        : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                      }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-saffron rounded-r-full" />
                    )}
                    <item.icon size={15} className="shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/[0.08] shrink-0 flex flex-col gap-2">
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.06]">
                <div className="w-8 h-8 bg-saffron rounded-full flex items-center justify-center shrink-0">
                  <span className="text-white text-sm font-bold">{avatarLetter}</span>
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-white text-sm font-semibold truncate leading-none">
                    {user?.name ?? 'Super Admin'}
                  </span>
                  <span className="text-[10px] text-white/50 font-bold uppercase tracking-widest leading-none mt-0.5">
                    operations
                  </span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-crimson hover:bg-crimson/10 w-full text-sm font-semibold transition-all duration-200"
              >
                <LogOut size={15} className="shrink-0" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile top bar */}
      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
        <div className="md:hidden h-14 border-b border-border bg-ink flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="p-2 rounded-xl hover:bg-white/10 text-white/70 transition-colors"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-saffron flex items-center justify-center text-white">
                <Shield size={13} />
              </div>
              <span className="font-fraunces font-bold text-white text-sm">Swad Link</span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl text-crimson hover:bg-white/10 transition-colors"
            aria-label="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
        {children}
      </main>
    </div>
  );
}
