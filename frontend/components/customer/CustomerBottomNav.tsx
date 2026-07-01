'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, UtensilsCrossed, ReceiptText, Gift } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/customer/dashboard', icon: Home, label: 'Home' },
  { href: '/customer/menu', icon: UtensilsCrossed, label: 'Menu' },
  { href: '/customer/orders', icon: ReceiptText, label: 'Orders' },
  { href: '/customer/loyalty', icon: Gift, label: 'Rewards' },
] as const;

export default function CustomerBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-border shadow-bottom-bar"
      aria-label="Main navigation"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex items-stretch max-w-lg mx-auto h-16">
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const active =
            pathname === href ||
            (href !== '/customer/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`flex-1 flex flex-col items-center justify-center gap-1 relative transition-colors ${
                active ? 'text-saffron' : 'text-ink-soft hover:text-ink'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full bg-saffron" />
              )}
              <Icon
                size={22}
                strokeWidth={active ? 2.5 : 1.75}
                aria-hidden="true"
              />
              <span className="text-[10px] font-bold tracking-wide leading-none">
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
