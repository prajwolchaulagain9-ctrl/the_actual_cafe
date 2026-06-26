'use client';

import { ReactNode, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, Building2, LayoutDashboard, LogOut, Menu, Shield, Users, X } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Overview', icon: LayoutDashboard, path: '/super-admin/dashboard' },
    { label: 'Cafes', icon: Building2, path: '/super-admin/cafes' },
    { label: 'Users', icon: Users, path: '/super-admin/users' },
    { label: 'Analytics', icon: BarChart3, path: '/super-admin/analytics' },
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
      <div className="flex items-center px-5 py-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-saffron flex items-center justify-center shrink-0">
            <Shield size={18} className="text-white" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-fraunces font-bold text-white text-base leading-none">SwadSync</span>
            <span className="text-[11px] text-saffron/80 font-semibold uppercase tracking-widest leading-none mt-0.5">Platform Admin</span>
          </div>
        </div>
      </div>
      <nav className="flex-1 py-4 px-3 flex flex-col gap-0.5 overflow-auto">
        {navItems.map((item) => (
          <button key={item.label} onClick={() => handleNavClick(item.path)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-sm font-semibold w-full text-left ${pathname.includes(item.path) ? 'bg-saffron text-white shadow-sm' : 'text-white/70 hover:text-white hover:bg-white/10'}`}>
            <item.icon size={16} className="shrink-0" />{item.label}
          </button>
        ))}
      </nav>
      <div className="p-3 border-t border-white/10 shrink-0 flex flex-col gap-2">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/10">
          <div className="w-8 h-8 bg-saffron rounded-full flex items-center justify-center shrink-0">
            <span className="text-white text-sm font-bold">{avatarLetter}</span>
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-white text-sm font-semibold truncate leading-none">{user?.name ?? 'Super Admin'}</span>
            <span className="text-[11px] text-white/60 font-semibold uppercase tracking-widest leading-none mt-0.5">platform admin</span>
          </div>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-300 hover:bg-white/10 w-full text-sm font-semibold transition-all duration-200">
          <LogOut size={16} className="shrink-0" /> Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full bg-paper flex font-jakarta">
      <aside className="w-64 bg-ink border-r border-white/10 shrink-0 h-screen sticky top-0 hidden md:flex flex-col z-40">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 bg-ink flex flex-col shadow-2xl">
            <div className="absolute top-4 right-4">
              <button onClick={() => setMobileOpen(false)} className="p-2 rounded-full hover:bg-white/10 text-white/60"><X size={20} /></button>
            </div>
            <SidebarContent />
          </aside>
        </div>
      )}

      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
        <div className="md:hidden h-14 border-b border-border bg-ink flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="p-2 rounded-xl hover:bg-white/10 text-white/70" aria-label="Open menu"><Menu size={22} /></button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-saffron flex items-center justify-center text-white"><Shield size={14} /></div>
              <span className="font-fraunces font-bold text-white text-sm">SwadSync</span>
            </div>
          </div>
          <button onClick={handleLogout} className="p-2 rounded-xl text-red-300 hover:bg-white/10" aria-label="Logout"><LogOut size={20} /></button>
        </div>
        {children}
      </main>
    </div>
  );
}
