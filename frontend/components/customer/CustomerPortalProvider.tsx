'use client';

import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode, type CSSProperties } from 'react';
import { Gift, Navigation, Store, UserRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { getScanSession } from '@/lib/qrSession';
import { getCustomerSummary, type CustomerPortalSummary } from '@/lib/services/customerPortalService';
import { canUseFeature } from '@/lib/planFeatures';
import { customerThemeFontClass, customerThemeStyle, normalizeCustomerTheme, type CustomerTheme } from '@/lib/customerTheme';

export type CustomerPortalTheme = CustomerTheme;

type CustomerPortalContextValue = {
  summary: CustomerPortalSummary | null;
  loading: boolean;
  refreshSummary: () => Promise<void>;
  tableId: string | null;
  customerTier: string | null;
  customerFeatures: {
    loyalty: boolean;
    reviews: boolean;
    coupons: boolean;
    streaks: boolean;
  };
  theme: CustomerTheme;
  themeStyle: CSSProperties;
};

const CustomerPortalContext = createContext<CustomerPortalContextValue | null>(null);

function firstName(name: string | null | undefined): string {
  return (name || 'Customer').trim().split(/\s+/)[0] || 'Customer';
}

export const CUSTOMER_FEATURES = {
  loyalty: 'loyalty',
  reviews: 'reviews',
  coupons: 'coupons',
  streaks: 'streaks',
} as const;

export function hasCustomerFeature(tier: string | null | undefined, feature: keyof typeof CUSTOMER_FEATURES): boolean {
  return canUseFeature(tier, feature);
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

  const customerTier = summary?.plan_tier ?? summary?.cafe?.plan_tier ?? null;
  const theme = useMemo(
    () => normalizeCustomerTheme(summary?.cafe?.customer_theme),
    [summary?.cafe?.customer_theme],
  );
  const themeStyle = useMemo(
    () => ({
      ...customerThemeStyle(theme),
      backgroundColor: 'var(--customer-background)',
      color: 'var(--customer-text)',
    }) as CSSProperties,
    [theme],
  );
  const customerFeatures = useMemo(() => ({
    loyalty: hasCustomerFeature(customerTier, 'loyalty'),
    reviews: hasCustomerFeature(customerTier, 'reviews'),
    coupons: hasCustomerFeature(customerTier, 'coupons'),
    streaks: hasCustomerFeature(customerTier, 'streaks'),
  }), [customerTier]);

  const value = useMemo<CustomerPortalContextValue>(
    () => ({ summary, loading, refreshSummary, tableId, customerTier, customerFeatures, theme, themeStyle }),
    [summary, loading, refreshSummary, tableId, customerTier, customerFeatures, theme, themeStyle],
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

export function CustomerPortalFrame({
  children,
  className = '',
  contentClassName = '',
}: {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  const { summary, loading, theme, themeStyle } = useCustomerPortal();
  const fontClass = customerThemeFontClass(theme.font);

  return (
    <div className={`min-h-screen ${fontClass} ${className}`.trim()} style={themeStyle}>
      {summary || loading ? <CustomerPortalSummaryBar /> : null}
      <div className={contentClassName}>
        {children}
      </div>
    </div>
  );
}

export function CustomerPortalSummaryBar() {
  const { summary, loading, customerFeatures } = useCustomerPortal();

  const shellStyle = {
    backgroundColor: 'var(--customer-surface)',
    borderBottomColor: 'var(--customer-border)',
  } as React.CSSProperties;
  const pointsStyle = {
    backgroundColor: 'var(--customer-primary-soft)',
    color: 'var(--customer-primary)',
  } as React.CSSProperties;
  const iconStyle = {
    backgroundColor: 'var(--customer-primary-soft)',
    color: 'var(--customer-primary)',
  } as React.CSSProperties;

  if (loading) {
    return (
      <div className="border-b" style={shellStyle}>
        <div className="mx-auto max-w-lg px-4 py-3">
          <div className="h-16 animate-pulse rounded-2xl bg-black/5" />
        </div>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  return (
    <div className="border-b" style={shellStyle}>
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={iconStyle}>
            {summary.cafe ? <Store size={18} /> : <UserRound size={18} />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold" style={{ color: 'var(--customer-text)' }}>
              {summary.cafe ? summary.cafe.name : `Hi, ${firstName(summary.customer_name)}`}
            </p>
            <p className="truncate text-xs" style={{ color: 'var(--customer-muted)' }}>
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
              className="hidden h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors hover:opacity-90 sm:flex"
              style={{ borderColor: 'var(--customer-border)', color: 'var(--customer-text)', backgroundColor: 'var(--customer-surface)' }}
            >
              <Navigation size={14} />
              Track
            </Link>
          )}
          {customerFeatures.loyalty && (
            <div className="rounded-2xl px-3 py-2 text-right" style={pointsStyle}>
              <p className="flex items-center justify-end gap-1 text-[10px] font-bold uppercase tracking-wide">
                <Gift size={11} />
                Points
              </p>
              <p className="text-base font-bold">
                {summary.points_balance.toLocaleString()} pts
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
