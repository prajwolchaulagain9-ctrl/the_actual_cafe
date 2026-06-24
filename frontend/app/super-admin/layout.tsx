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

  const handleLogout = () => { const role = user?.role; const cafeLoginToken = useAuthStore.getState().cafeLoginToken; logout(); router.push(logoutRouteForRole(role, cafeLoginToken)); };

  const handleNavClick = (path: string) => {
    router.push(path);
    setMobileOpen(false);
  };

  const SidebarContent = () => (
    <>
      <div className="h-20 flex items-center px-6 border-b border-border shrink-0">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-saffron to-amber-500 flex items-center justify-center font-bold text-white text-sm mr-3 shadow-sm">
          <Shield size={18} />
        </div>
        <div>
          <p className="font-bold text-ink text-sm">SwadSync</p>
          <p className="text-ink-soft text-xs">Super Admin</p>
        </div>
      </div>
      <nav className="flex-1 py-6 px-4 flex flex-col gap-1 overflow-auto">
        {navItems.map((item) => (
          <button
            key={item.label}
            onClick={() => handleNavClick(item.path)}
            className={`flex items-center gap-3 p-3 rounded-lg transition-all text-sm font-semibold w-full text-left ${
              pathname.includes(item.path)
                ? 'bg-saffron text-white shadow-sm'
                : 'text-ink-soft hover:bg-paper-dark hover:text-ink'
            }`}
          >
            <item.icon size={18} />
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-border shrink-0">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 p-3 rounded-lg text-crimson hover:bg-red-50 w-full text-sm font-semibold transition-colors"
        >
          <LogOut size={18} /> Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full bg-paper flex font-jakarta">
      {/* Desktop sidebar */}
      <aside className="w-64 bg-white border-r border-border shrink-0 h-screen sticky top-0 hidden md:flex flex-col z-40">
        <SidebarContent />
      </aside>

      {/* Mobile slide-in drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Overlay */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          {/* Drawer */}
          <aside className="absolute left-0 top-0 h-full w-72 bg-white flex flex-col shadow-2xl">
            <div className="absolute top-4 right-4">
              <button
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-full hover:bg-paper-dark text-ink-soft"
              >
                <X size={20} />
              </button>
            </div>
            <SidebarContent />
          </aside>
        </div>
      )}

      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
        {/* Mobile top bar */}
        <div className="md:hidden h-16 border-b border-border bg-white flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="p-2 rounded-lg hover:bg-paper-dark text-ink-soft"
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-saffron flex items-center justify-center text-white">
                <Shield size={14} />
              </div>
              <p className="font-bold text-ink text-sm">Super Admin</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-crimson hover:bg-red-50"
            aria-label="Logout"
          >
            <LogOut size={20} />
          </button>
        </div>
        {children}
      </main>
    </div>
  );
}

