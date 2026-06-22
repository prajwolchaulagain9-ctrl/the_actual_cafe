'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getScanSession } from '@/lib/qrSession';

import { useAuthStore } from '@/store/authStore';

export default function CustomerLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { logout } = useAuthStore();

  useEffect(() => {
    // Check for active QR session
    const session = getScanSession();
    if (!session) {
      // No active session — kick to QR gate
      logout(); // clear out auth as well if they don't have a table session
      router.replace('/qr-gate');
      return;
    }

    // Optional: Also check if they are logged in as customer, if auth is required for /customer routes.
    // If auth is optional for browsing the menu but required for ordering, then we only check QR session.
    // In this app, users can browse the menu without auth, but need it for some things.
    // Actually, earlier prompt said: "A person after being logged out tries to open the link without qr code scan shouldn't be allowed to go to that cafe".
    // So if no QR session -> qr-gate.
  }, [router, logout]);

  // We show a loading state while checking? No, just let it render and redirect if needed.
  return <>{children}</>;
}
