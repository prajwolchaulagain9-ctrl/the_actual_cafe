'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getScanSession } from '@/lib/qrSession';
import { getMe } from '@/lib/services/authService';
import CustomerBottomNav from '@/components/customer/CustomerBottomNav';
import { CustomerPortalProvider, CustomerPortalSummaryBar } from '@/components/customer/CustomerPortalProvider';

const COMPLETE_PROFILE_ROUTE = '/customer/complete-profile';
const SESSION_FREE_ROUTES = ['/customer/dashboard', '/customer/orders', '/customer/loyalty', '/customer/track', COMPLETE_PROFILE_ROUTE];

export default function CustomerLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function checkAccess() {
      const session = getScanSession();

      try {
        const user = await getMe();
        if (user.role !== 'customer') throw new Error('Not a customer');

        if (!user.phone && pathname !== COMPLETE_PROFILE_ROUTE) {
          if (!cancelled) {
            router.replace(`${COMPLETE_PROFILE_ROUTE}?next=${encodeURIComponent(pathname)}`);
          }
          return;
        }

        const isSessionFree = SESSION_FREE_ROUTES.some((route) => pathname.startsWith(route));
        if (session || isSessionFree) {
          if (!cancelled) setAuthorized(true);
          return;
        }
      } catch {
        if (session) {
          if (!cancelled) setAuthorized(true);
          return;
        }
      }

      if (!cancelled) {
        router.replace('/qr-gate');
      }
    }

    void checkAccess();
    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  if (!authorized) return null;

  const isCompleteProfile = pathname === COMPLETE_PROFILE_ROUTE;

  return (
    <CustomerPortalProvider enabled={!isCompleteProfile}>
      <div style={{ paddingBottom: isCompleteProfile ? 0 : 'calc(64px + env(safe-area-inset-bottom))' }}>
        {!isCompleteProfile && <CustomerPortalSummaryBar />}
        {children}
      </div>
      {!isCompleteProfile && <CustomerBottomNav />}
    </CustomerPortalProvider>
  );
}
