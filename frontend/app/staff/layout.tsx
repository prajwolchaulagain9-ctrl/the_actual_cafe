'use client';
import { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ClipboardList, LayoutDashboard, LayoutGrid, ChefHat, LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

export default function StaffLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuthStore();

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/staff/dashboard' },
    { label: 'POS', icon: LayoutGrid, path: '/staff/pos' },
    { label: 'Kitchen', icon: ChefHat, path: '/staff/kitchen' },
    { label: 'Orders', icon: ClipboardList, path: '/staff/orders' },
  ];

  const handleLogout = () => {
    logout();
    router.push('/auth/login');
  };

  return (
    <div className="min-h-screen w-full bg-paper flex flex-col md:flex-row font-sora">
      <div className="md:hidden h-14 bg-ink text-white flex items-center justify-between px-4 sticky top-0 z-40">
        <h1 className="font-bold text-lg">Swad-Sync Staff</h1>
        <button onClick={handleLogout} className="p-2 text-white/80 hover:text-white"><LogOut size={20} /></button>
      </div>

      <div className="hidden md:flex w-24 lg:w-64 bg-ink flex-col h-screen sticky top-0 z-40">
        <div className="h-20 flex items-center justify-center lg:justify-start lg:px-6 border-b border-white/10">
          <div className="w-10 h-10 bg-saffron rounded-xl flex items-center justify-center font-bold text-white shrink-0">CP</div>
          <h1 className="font-bold text-white ml-3 hidden lg:block">Swad-Sync Staff</h1>
        </div>
        <div className="flex-1 py-6 px-3 flex flex-col gap-2">
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={() => router.push(item.path)}
              className={`flex items-center justify-center lg:justify-start gap-3 p-3 lg:px-4 rounded-xl transition-colors ${
                pathname.includes(item.path) ? 'bg-saffron text-white' : 'text-white/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <item.icon size={24} />
              <span className="font-medium hidden lg:block">{item.label}</span>
            </button>
          ))}
        </div>
        <div className="p-4 border-t border-white/10">
          <button onClick={handleLogout} className="flex items-center justify-center lg:justify-start gap-3 p-3 lg:px-4 rounded-xl text-crimson-light hover:bg-crimson/10 w-full transition-colors">
            <LogOut size={24} />
            <span className="font-medium hidden lg:block">Logout</span>
          </button>
        </div>
      </div>

      <main className="flex-1 flex flex-col min-h-0 overflow-auto pb-20 md:pb-0">
        {children}
      </main>

      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-border flex items-center justify-around h-16 pb-safe z-50 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        {navItems.map((item) => (
          <button
            key={item.label}
            onClick={() => router.push(item.path)}
            className={`flex flex-col items-center justify-center w-full h-full gap-1 ${
              pathname.includes(item.path) ? 'text-saffron' : 'text-ink-soft'
            }`}
          >
            <item.icon size={22} className={pathname.includes(item.path) ? 'text-saffron' : 'text-ink-soft'} />
            <span className="text-[10px] font-medium">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
