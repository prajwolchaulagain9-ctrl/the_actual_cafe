'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getScanSession } from '@/lib/qrSession';
import { getMe } from '@/lib/services/authService';
import CustomerBottomNav from '@/components/customer/CustomerBottomNav';

const COMPLETE_PROFILE_ROUTE = '/customer/complete-profile';
// Pages a logged-in customer can access without an active QR session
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

        // Menu/table pages require an active QR scan session.
        // Dashboard, orders, loyalty, and profile are accessible without one.
        const isSessionFree = SESSION_FREE_ROUTES.some((r) => pathname.startsWith(r));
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
        // Don't logout — user may be authenticated but just lacks a QR session.
        // Redirect to qr-gate so they can scan; their login is preserved.
        router.replace('/qr-gate');
      }
    }

    checkAccess();
    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  if (!authorized) return null;

  const isCompleteProfile = pathname === COMPLETE_PROFILE_ROUTE;

  return (
    <>
      <div style={{ paddingBottom: isCompleteProfile ? 0 : 'calc(64px + env(safe-area-inset-bottom))' }}>
        {children}
      </div>
      {!isCompleteProfile && <CustomerBottomNav />}
    </>
  );
}
