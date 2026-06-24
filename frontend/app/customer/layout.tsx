'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getScanSession } from '@/lib/qrSession';
import { getMe } from '@/lib/services/authService';

import { useAuthStore } from '@/store/authStore';

const PUBLIC_CUSTOMER_ROUTES = ['/customer/dashboard', '/customer/orders', '/customer/loyalty'];

export default function CustomerLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { logout } = useAuthStore();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function checkAccess() {
      const session = getScanSession();
      if (session) {
        if (!cancelled) setAuthorized(true);
        return;
      }

      // Allow access to non-menu customer pages if logged in
      const isPublicRoute = PUBLIC_CUSTOMER_ROUTES.some((route) => pathname.startsWith(route));
      if (isPublicRoute) {
        try {
          await getMe();
          if (!cancelled) setAuthorized(true);
          return;
        } catch {
          // Not logged in — fall through to redirect
        }
      }

      if (!cancelled) {
        logout();
        router.replace('/qr-gate');
      }
    }
    checkAccess();
    return () => { cancelled = true; };
  }, [router, logout, pathname]);

  if (!authorized) return null;
  return <>{children}</>;
}
