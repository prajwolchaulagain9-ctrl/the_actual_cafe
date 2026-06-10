'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getMe } from '@/lib/services/authService';
import { dashboardRouteForRole, type AppRole } from '@/lib/routes';
import { useAuthStore } from '@/store/authStore';

export default function OAuthCallbackPage() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getMe()
      .then((user) => {
        if (!active) return;
        const role = user.role.toUpperCase() as AppRole;
        setUser({ id: user.id, cafe_id: user.cafe_id, name: user.name, email: user.email, role });
        router.replace(dashboardRouteForRole(role));
      })
      .catch(() => {
        if (!active) return;
        setError('Google sign-in completed, but the session cookie was not available to the app. Please try again.');
      });

    return () => {
      active = false;
    };
  }, [router, setUser]);

  return (
    <main className="min-h-screen bg-paper flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white border border-border rounded-2xl shadow-card p-6 text-center">
        {!error ? (
          <>
            <Loader2 size={28} className="mx-auto animate-spin text-saffron" />
            <h1 className="mt-4 font-jakarta text-xl font-bold text-ink">Continuing sign-in</h1>
            <p className="mt-2 text-sm text-ink-soft">Checking your Google session...</p>
          </>
        ) : (
          <>
            <h1 className="font-jakarta text-xl font-bold text-ink">Sign-in needs attention</h1>
            <p className="mt-2 text-sm text-ink-soft">{error}</p>
            <Link href="/auth/login" className="mt-5 min-h-11 rounded-lg bg-saffron text-white px-4 flex items-center justify-center font-semibold">
              Back to login
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
