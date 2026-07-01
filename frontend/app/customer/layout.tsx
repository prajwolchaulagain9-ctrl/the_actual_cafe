'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getScanSession } from '@/lib/qrSession';
import { getMe } from '@/lib/services/authService';
import { useAuthStore } from '@/store/authStore';
import CustomerBottomNav from '@/components/customer/CustomerBottomNav';

const COMPLETE_PROFILE_ROUTE = '/customer/complete-profile';

export default function CustomerLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { logout } = useAuthStore();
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
            setAuthorized(true);
            router.replace(`${COMPLETE_PROFILE_ROUTE}?next=${encodeURIComponent(pathname)}`);
          }
          return;
        }

        // Every customer panel page requires an active QR session.
        if (session || pathname === COMPLETE_PROFILE_ROUTE) {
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
        logout();
        router.replace('/qr-gate');
      }
    }

    checkAccess();
    return () => {
      cancelled = true;
    };
  }, [router, logout, pathname]);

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
