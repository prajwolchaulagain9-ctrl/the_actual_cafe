'use client';
import { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, Gift, LayoutDashboard, MessageSquare, Package, QrCode, FileText, LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuthStore();

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/admin/dashboard' },
    { label: 'Cafes', icon: Building2, path: '/admin/cafes' },
    { label: 'Menu', icon: FileText, path: '/admin/menu' },
    { label: 'Tables', icon: QrCode, path: '/admin/tables' },
    { label: 'Reviews', icon: MessageSquare, path: '/admin/reviews' },
    { label: 'Loyalty', icon: Gift, path: '/admin/loyalty' },
    { label: 'Inventory', icon: Package, path: '/admin/inventory' }
  ];

  return (
    <div className="min-h-screen w-full bg-paper flex font-jakarta">
      <div className="w-64 bg-white border-r border-border hidden md:flex flex-col shrink-0 h-screen sticky top-0 z-40">
        <div className="h-20 flex items-center px-6 border-b border-border shrink-0">
          <div className="w-8 h-8 bg-forest rounded flex items-center justify-center font-bold text-white mr-3">CP</div>
          <h1 className="font-bold text-lg text-ink">Admin Portal</h1>
        </div>
        <div className="flex-1 py-6 px-4 flex flex-col gap-1 overflow-auto">
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={() => router.push(item.path)}
              className={`flex items-center gap-3 p-3 rounded-xl transition-colors text-sm font-semibold ${
                pathname.includes(item.path) ? 'bg-forest text-white' : 'text-ink-soft hover:bg-paper-dark'
              }`}
            >
              <item.icon size={20} />
              {item.label}
            </button>
          ))}
        </div>
        <div className="p-4 border-t border-border shrink-0">
          <button onClick={() => { logout(); router.push('/auth/login'); }} className="flex items-center gap-3 p-3 rounded-xl text-crimson hover:bg-crimson-light w-full text-sm font-semibold transition-colors">
            <LogOut size={20} />
            Logout
          </button>
        </div>
      </div>

      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
        <div className="md:hidden h-16 border-b border-border bg-white flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
           <div className="flex items-center gap-2">
             <div className="w-8 h-8 bg-forest rounded flex items-center justify-center font-bold text-white">CP</div>
             <h1 className="font-bold text-lg text-ink">Admin Portal</h1>
           </div>
           <button onClick={() => { logout(); router.push('/auth/login'); }}><LogOut size={20} className="text-crimson" /></button>
        </div>
        {children}
      </main>
    </div>
  );
}
