'use client';
import { ReactNode, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, Home, ShoppingBag, Timer } from 'lucide-react';
import { useCartStore } from '@/store/cartStore';

export default function MenuLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { getTotalItems } = useCartStore();
  const cartCount = getTotalItems();

  const isHero = pathname === '/menu';

  const navItems = useMemo(() => [
    { label: 'Menu', icon: Home, path: '/menu/browse' },
    { label: 'Cart', icon: ShoppingBag, path: '/menu/cart', badge: cartCount },
    { label: 'Track', icon: Timer, path: '/menu/track/ORD-147' },
    {
      label: 'Waiter',
      icon: Bell,
      path: '#',
      action: () => {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('waiter_requested'));
        }
      },
    },
  ], [cartCount]);

  return (
    <div className="min-h-screen w-full bg-paper pt-safe relative pb-safe">
      <main className={`w-full h-full ${!isHero ? 'pb-20' : ''}`}>
        {children}
      </main>

      {!isHero && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-border shadow-bottom-bar z-50 pb-safe">
          <div className="h-16 flex items-center justify-around px-2">
            {navItems.map((item) => (
              <button 
                key={item.label}
                onClick={() => item.action ? item.action() : router.push(item.path)}
                className={`flex flex-col items-center justify-center w-full h-full gap-1 ${item.path !== '#' && pathname.includes(item.path) ? 'text-saffron' : 'text-ink-soft hover:text-ink'}`}
              >
                <div className="relative">
                  <item.icon size={24} />
                  {item.badge && item.badge > 0 && (
                    <span className="absolute -top-1 -right-2 bg-crimson text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium font-dm-sans">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
