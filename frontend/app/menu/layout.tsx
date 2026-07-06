'use client';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Home, ShoppingBag, Timer } from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import CustomerAccountNav from '@/components/customer/CustomerAccountNav';
import { getScanSession } from '@/lib/qrSession';
import { getPublicMenu } from '@/lib/services/cafeService';
import { canUseFeature } from '@/lib/planFeatures';
import { getMe } from '@/lib/services/authService';

export default function MenuLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { getTotalItems, lastOrderId, tableId, qrToken } = useCartStore();
  const cartCount = getTotalItems();
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [showRewards, setShowRewards] = useState(false);

  const isHero = pathname === '/menu';
  const currentCafeMenuPath = useMemo(() => {
    if (tableId) {
      const params = qrToken ? `?qr=${encodeURIComponent(qrToken)}` : '';
      return `/customer/tables/${tableId}/menu${params}`;
    }
    return '/customer/menu';
  }, [tableId, qrToken]);

  useEffect(() => {
    let cancelled = false;
    const session = getScanSession();
    if (!session) {
      router.replace('/qr-gate');
      return;
    }

    getMe()
      .then((user) => { if (!cancelled) setCustomerName(user.role === 'customer' ? user.name : null); })
      .catch(() => null);

    void getPublicMenu(session.tableId)
      .then((menu) => {
        if (!cancelled) setShowRewards(canUseFeature(menu.cafe?.plan_tier, 'loyalty'));
      })
      .catch(() => {
        if (!cancelled) setShowRewards(false);
      });

    return () => { cancelled = true; };
  }, [router]);

  const navItems = useMemo(() => [
    { label: 'Menu', icon: Home, path: currentCafeMenuPath },
    { label: 'Cart', icon: ShoppingBag, path: '/menu/cart', badge: cartCount },
    { label: 'Track', icon: Timer, path: lastOrderId ? `/customer/track/${lastOrderId}` : null, disabled: !lastOrderId },
  ], [cartCount, currentCafeMenuPath, lastOrderId]);

  return (
    <div className="min-h-screen w-full bg-paper pt-safe relative pb-safe">
      {!isHero && (
        <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-border">
          <div className="max-w-5xl mx-auto min-h-16 px-4 py-2 flex items-center justify-end">
            <CustomerAccountNav customerName={customerName} lastOrderId={lastOrderId} showRewards={showRewards} />
          </div>
        </div>
      )}

      <main className={`w-full h-full ${!isHero ? 'pb-20' : ''}`}>
        {children}
      </main>

      {!isHero && (
        <div className="fixed bottom-0 left-0 right-0 bg-paper border-t border-border shadow-bottom-bar z-50 pb-safe">
          <div className="h-16 flex items-center justify-around px-2">
            {navItems.map((item) => (
              <button 
                key={item.label}
                onClick={() => item.path ? router.push(item.path) : undefined}
                disabled={item.disabled}
                className={`flex flex-col items-center justify-center w-full h-full gap-1 disabled:opacity-40 disabled:cursor-not-allowed ${item.path && pathname.includes(item.path) ? 'text-saffron' : 'text-ink-soft hover:text-ink'}`}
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
