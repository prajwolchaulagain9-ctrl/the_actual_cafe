'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Home, UtensilsCrossed, ReceiptText, Gift } from 'lucide-react';
import { getScanSession } from '@/lib/qrSession';
import { hasCustomerFeature, useCustomerPortal } from '@/components/customer/CustomerPortalProvider';

type Props = {
  isLoggedIn?: boolean;
  planTier?: string | null;
};

const LOGIN_REQUIRED_ROUTE = '/customer/login-required';

export default function CustomerBottomNav({ isLoggedIn = false, planTier = null }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const { summary } = useCustomerPortal();
  const points = summary?.points_balance ?? null;
  const tier = summary?.plan_tier ?? summary?.cafe?.plan_tier ?? planTier;
  const showRewards = hasCustomerFeature(tier, 'loyalty');
  const menuHref = (() => {
    const session = getScanSession();
    return session ? `/customer/tables/${session.tableId}/menu` : null;
  })();
  const protectedHref = (href: string) => (isLoggedIn ? href : `${LOGIN_REQUIRED_ROUTE}?next=${encodeURIComponent(href)}`);

  const navItems = [
    { href: protectedHref('/customer/dashboard'), icon: Home, label: 'Home', onClick: undefined as (() => void) | undefined },
    {
      href: menuHref ?? '/qr-gate',
      icon: UtensilsCrossed,
      label: 'Menu',
      onClick: !menuHref ? () => router.push('/qr-gate') : undefined,
    },
    { href: protectedHref('/customer/orders'), icon: ReceiptText, label: 'Orders', onClick: undefined },
    ...(showRewards ? [{ href: protectedHref('/customer/loyalty'), icon: Gift, label: 'Rewards', onClick: undefined as (() => void) | undefined }] : []),
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 border-t backdrop-blur-md"
      aria-label="Main navigation"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
        backgroundColor: 'var(--customer-surface)',
        borderTopColor: 'var(--customer-border)',
      }}
    >
      <div className="flex items-stretch max-w-lg mx-auto h-16">
        {navItems.map(({ href, icon: Icon, label, onClick }) => {
          const active =
            pathname === href ||
            (label === 'Menu' && (pathname.startsWith('/customer/menu') || pathname.startsWith('/customer/tables'))) ||
            (isLoggedIn && label === 'Orders' && pathname.startsWith('/customer/track')) ||
            (isLoggedIn && label !== 'Menu' && label !== 'Home' && pathname.startsWith(href));
          return (
            <Link
              key={label}
              href={href}
              onClick={onClick ? (event) => { event.preventDefault(); onClick(); } : undefined}
              className={`flex-1 flex flex-col items-center justify-center gap-1 relative transition-colors ${active ? '' : 'hover:opacity-80'}`}
              style={{ color: active ? 'var(--customer-primary)' : 'var(--customer-muted)' }}
              aria-current={active ? 'page' : undefined}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full" style={{ backgroundColor: 'var(--customer-accent)' }} />
              )}
              <span className="relative">
                <Icon size={22} strokeWidth={active ? 2.5 : 1.75} aria-hidden="true" />
                {isLoggedIn && showRewards && label === 'Rewards' && points !== null && points > 0 && (
                  <span className="absolute -top-2 -right-4 min-w-7 rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none text-white shadow-sm" style={{ backgroundColor: 'var(--customer-accent)' }}>
                    {points > 999 ? '999+' : points}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-bold tracking-wide leading-none">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
