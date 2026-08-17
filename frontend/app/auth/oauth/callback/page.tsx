'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { completeOAuthSignIn, getMe } from '@/lib/services/authService';
import { dashboardRouteForRole, type AppRole } from '@/lib/routes';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';
import { getScanSession } from '@/lib/qrSession';

type AuthCheckError = {
  response?: {
    status?: number;
    data?: {
      detail?: {
        code?: string;
        message?: string;
      };
    };
  };
  message?: string;
};

function apiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/v1`;
  }
  return process.env.NEXT_PUBLIC_API_URL || '/api/v1';
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function OAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const next = searchParams?.get('next');

  useEffect(() => {
    let active = true;

    async function finishSignIn() {
      const ticket = searchParams?.get('ticket');
      let lastError: AuthCheckError | null = null;

      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          let user;
          if (ticket && attempt === 0) {
            // Exchange the ticket for session cookies. The response already
            // contains the user object, so we don't need a separate getMe()
            // call (which would race against the browser applying the new cookies).
            const result = await completeOAuthSignIn(ticket);
            if (result.user) {
              user = await getMe().catch(() => null);
              if (!user) {
                // cookies applied but getMe returned null — wait a tick and retry
                await wait(300);
                user = await getMe();
              }
            } else {
              user = await getMe();
            }
          } else {
            await wait(attempt * 400);
            user = await getMe();
          }
          if (!active) return;
          const role = user.role.toUpperCase() as AppRole;
          setUser({ id: user.id, name: user.name, email: user.email, role });
          let postLoginRoute = dashboardRouteForRole(role);
          if (next && next.startsWith('/')) {
            postLoginRoute = next;
          }
          if (role === 'CUSTOMER') {
            const qrSession = getScanSession();
            if (qrSession) {
              await api.post('/scans/record', { qr_token: qrSession.qrToken, table_id: qrSession.tableId }).catch(() => {});
              postLoginRoute = `/customer/tables/${qrSession.tableId}/menu?qr=${encodeURIComponent(qrSession.qrToken)}`;
            }
            if (!user.phone) {
              postLoginRoute = `/customer/complete-profile?next=${encodeURIComponent(postLoginRoute)}`;
            }
          }
          router.replace(postLoginRoute);
          return;
        } catch (err) {
          lastError = err as AuthCheckError;
          // Ticket exchange failed (e.g. CONFLICT). No session cookies were set,
          // so retrying getMe() would only surface a misleading 401 — surface the
          // real error instead of masking it with the getMe() retries below.
          if (ticket && attempt === 0) break;
          await wait(500);
        }
      }

      if (!active) return;
      const detail = lastError?.response?.data?.detail;
      const status = lastError?.response?.status ? ` Status: ${lastError.response.status}.` : '';
      if (detail?.code === 'CONFLICT') {
        setError(detail.message || 'This Google account is already linked to another role. Use customer login for table access, or owner/staff login for the dashboard.');
      } else {
        setError(`Google sign-in completed, but the app could not read your backend session.${status} API: ${apiBaseUrl()}`);
      }
    }

    finishSignIn();

    return () => {
      active = false;
    };
  }, [next, router, searchParams, setUser]);

  return (
    <main className="min-h-screen bg-paper flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-paper border border-border rounded-2xl shadow-card p-6 text-center">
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

export default function OAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-paper flex items-center justify-center px-4">
          <div className="w-full max-w-sm bg-paper border border-border rounded-2xl shadow-card p-6 text-center">
            <Loader2 size={28} className="mx-auto animate-spin text-saffron" />
            <h1 className="mt-4 font-jakarta text-xl font-bold text-ink">Continuing sign-in</h1>
            <p className="mt-2 text-sm text-ink-soft">Checking your Google session...</p>
          </div>
        </main>
      }
    >
      <OAuthCallbackContent />
    </Suspense>
  );
}
