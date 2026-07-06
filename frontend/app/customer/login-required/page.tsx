'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LockKeyhole, ScanLine } from 'lucide-react';
import { getScanSession } from '@/lib/qrSession';

export default function CustomerLoginRequiredPage() {
  const searchParams = useSearchParams();
  const next = searchParams?.get('next') || '/customer/dashboard';
  const session = getScanSession();
  const menuHref = session ? `/customer/tables/${session.tableId}/menu` : '/qr-gate';
  const loginHref = `/auth/login?next=${encodeURIComponent(next)}`;

  return (
    <main className="min-h-screen bg-paper px-4 py-8 font-jakarta flex items-center justify-center">
      <section className="w-full max-w-sm rounded-3xl border border-border bg-white p-6 text-center shadow-card">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-saffron-light text-saffron">
          <LockKeyhole size={28} />
        </div>
        <h1 className="mt-5 font-fraunces text-2xl font-bold text-ink">Please login to access</h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          Guests can browse the table menu, but Home, Orders, and Rewards need a customer account.
        </p>
        <div className="mt-6 space-y-3">
          <Link
            href={loginHref}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-saffron text-sm font-bold text-white transition-colors hover:bg-saffron-dark"
          >
            Sign in
          </Link>
          <Link
            href={menuHref}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold text-ink transition-colors hover:bg-paper-dark"
          >
            <ScanLine size={16} />
            Back to menu
          </Link>
        </div>
      </section>
    </main>
  );
}
