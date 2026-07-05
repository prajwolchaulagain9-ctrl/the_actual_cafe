'use client';

import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Gift, Navigation, Store, UserRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { getScanSession } from '@/lib/qrSession';
import { getCustomerSummary, type CustomerPortalSummary } from '@/lib/services/customerPortalService';

type CustomerPortalContextValue = {
  summary: CustomerPortalSummary | null;
  loading: boolean;
  refreshSummary: () => Promise<void>;
  tableId: string | null;
};

const CustomerPortalContext = createContext<CustomerPortalContextValue | null>(null);

function firstName(name: string | null | undefined): string {
  return (name || 'Customer').trim().split(/\s+/)[0] || 'Customer';
}

export function CustomerPortalProvider({
  children,
  enabled = true,
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const pathname = usePathname();
  const [summary, setSummary] = useState<CustomerPortalSummary | null>(null);
  const [loading, setLoading] = useState(enabled);

  const tableId = getScanSession()?.tableId ?? null;

  const refreshSummary = useCallback(async () => {
    if (!enabled) {
      setSummary(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const next = await getCustomerSummary(tableId);
      setSummary(next);
    } catch {
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [enabled, tableId]);

  useEffect(() => {
    void refreshSummary();
  }, [pathname, refreshSummary]);

  const value = useMemo<CustomerPortalContextValue>(
    () => ({ summary, loading, refreshSummary, tableId }),
    [summary, loading, refreshSummary, tableId],
  );

  return (
    <CustomerPortalContext.Provider value={value}>
      {children}
    </CustomerPortalContext.Provider>
  );
}

export function useCustomerPortal() {
  const value = useContext(CustomerPortalContext);
  if (!value) {
    throw new Error('useCustomerPortal must be used inside CustomerPortalProvider.');
  }
  return value;
}

export function CustomerPortalSummaryBar() {
  const { summary, loading } = useCustomerPortal();

  if (loading) {
    return (
      <div className="border-b border-border bg-white">
        <div className="mx-auto max-w-lg px-4 py-3">
          <div className="h-16 animate-pulse rounded-2xl bg-paper-dark" />
        </div>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  return (
    <div className="border-b border-border bg-white">
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-saffron-light text-saffron">
            {summary.cafe ? <Store size={18} /> : <UserRound size={18} />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">
              {summary.cafe ? summary.cafe.name : `Hi, ${firstName(summary.customer_name)}`}
            </p>
            <p className="truncate text-xs text-ink-soft">
              {summary.cafe
                ? `${firstName(summary.customer_name)} is ordering here`
                : 'Your Swad Link profile'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {summary.active_order_id && (
            <Link
              href={`/customer/track/${summary.active_order_id}`}
              className="hidden h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-semibold text-ink transition-colors hover:bg-paper-dark sm:flex"
            >
              <Navigation size={14} />
              Track
            </Link>
          )}
          <div className="rounded-2xl bg-saffron-light px-3 py-2 text-right">
            <p className="flex items-center justify-end gap-1 text-[10px] font-bold uppercase tracking-wide text-saffron">
              <Gift size={11} />
              Points
            </p>
            <p className="text-base font-bold text-saffron">
              {summary.points_balance.toLocaleString()} pts
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
