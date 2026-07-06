'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getScanSession } from '@/lib/qrSession';
import { getMe } from '@/lib/services/authService';
import CustomerBottomNav from '@/components/customer/CustomerBottomNav';
import { CustomerPortalProvider, CustomerPortalSummaryBar } from '@/components/customer/CustomerPortalProvider';

const COMPLETE_PROFILE_ROUTE = '/customer/complete-profile';
const LOGIN_REQUIRED_ROUTE = '/customer/login-required';
const GUEST_ALLOWED_ROUTES = ['/customer/menu', '/customer/tables', '/customer/track', LOGIN_REQUIRED_ROUTE];

function startsWithAny(pathname: string, routes: string[]): boolean {
  return routes.some((route) => pathname.startsWith(route));
}

export default function CustomerLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [authorized, setAuthorized] = useState(false);
  const [isLoggedInCustomer, setIsLoggedInCustomer] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAuthorized(false);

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

        if (!cancelled) {
          setIsLoggedInCustomer(true);
          setAuthorized(true);
        }
        return;
      } catch {
        if (session && startsWithAny(pathname, GUEST_ALLOWED_ROUTES)) {
          if (!cancelled) {
            setIsLoggedInCustomer(false);
            setAuthorized(true);
          }
          return;
        }
      }

      if (!cancelled) {
        const destination = session
          ? `${LOGIN_REQUIRED_ROUTE}?next=${encodeURIComponent(pathname)}`
          : '/qr-gate';
        router.replace(destination);
      }
    }

    void checkAccess();
    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  if (!authorized) return null;

  const isCompleteProfile = pathname === COMPLETE_PROFILE_ROUTE;
  const isLoginRequired = pathname === LOGIN_REQUIRED_ROUTE;
  const portalEnabled = isLoggedInCustomer && !isCompleteProfile && !isLoginRequired;

  return (
    <CustomerPortalProvider enabled={portalEnabled}>
      <div style={{ paddingBottom: isCompleteProfile ? 0 : 'calc(64px + env(safe-area-inset-bottom))' }}>
        {portalEnabled && <CustomerPortalSummaryBar />}
        {children}
      </div>
      {!isCompleteProfile && !isLoginRequired && <CustomerBottomNav isLoggedIn={isLoggedInCustomer} />}
    </CustomerPortalProvider>
  );
}
