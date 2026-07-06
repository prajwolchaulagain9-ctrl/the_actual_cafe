'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { LogOut, BarChart3, Gift, MapPin, Navigation, ReceiptText, Sparkles, UtensilsCrossed } from 'lucide-react';
import { logout as logoutRequest } from '@/lib/services/authService';
import { getCustomerAnalytics, type CustomerAnalytics } from '@/lib/services/customerPortalService';
import { listMyOrders, type OrderResponse } from '@/lib/services/orderService';
import { useCustomerPortal } from '@/components/customer/CustomerPortalProvider';
import { getScanSession } from '@/lib/qrSession';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';
import { useRouter } from 'next/navigation';

function toNumber(value: string | number | null | undefined): number {
  return Number(value || 0);
}

function formatMoney(value: string | number | null | undefined): string {
  return `Rs ${toNumber(value).toLocaleString()}`;
}

function formatDateTime(value: string | null): string {
  if (!value) return 'No paid orders yet';
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function firstName(name: string | null | undefined): string {
  return (name || 'Customer').trim().split(/\s+/)[0] || 'Customer';
}

export default function CustomerDashboardPage() {
  const router = useRouter();
  const { logout } = useAuthStore();
  const { summary, loading: summaryLoading, tableId, customerFeatures, themeStyle } = useCustomerPortal();
  const [recentOrders, setRecentOrders] = useState<OrderResponse[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [analytics, setAnalytics] = useState<CustomerAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(Boolean(tableId));

  useEffect(() => {
    let cancelled = false;

    listMyOrders()
      .then((orders) => {
        if (!cancelled) setRecentOrders(orders.slice(0, 4));
      })
      .catch(() => {
        if (!cancelled) setRecentOrders([]);
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!tableId) {
      setAnalytics(null);
      setAnalyticsLoading(false);
      return;
    }

    setAnalyticsLoading(true);
    getCustomerAnalytics(tableId)
      .then((data) => {
        if (!cancelled) setAnalytics(data);
      })
      .catch(() => {
        if (!cancelled) setAnalytics(null);
      })
      .finally(() => {
        if (!cancelled) setAnalyticsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tableId]);

  const handleLogout = async () => {
    try {
      await logoutRequest();
    } catch {
      // ignore
    } finally {
      const role = useAuthStore.getState().user?.role;
      const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
      logout();
      import('@/lib/qrSession').then(({ clearScanSession }) => clearScanSession());
      router.push(logoutRouteForRole(role, cafeLoginToken));
    }
  };

  const menuHref = useMemo(() => {
    const session = getScanSession();
    return session ? `/customer/tables/${session.tableId}/menu` : '/customer/menu';
  }, []);

  const chartMaxSpend = Math.max(...(analytics?.chart.map((point) => toNumber(point.spend)) ?? [0]), 1);

  return (
    <main className="min-h-screen font-jakarta" style={themeStyle}>
      <header className="sticky top-0 z-30 border-b backdrop-blur-md" style={{ backgroundColor: 'var(--customer-surface)', borderBottomColor: 'var(--customer-border)' }}>
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--customer-primary)' }}>Swad Link</p>
            <h1 className="truncate font-fraunces text-lg font-bold" style={{ color: 'var(--customer-text)' }}>
              {summary?.cafe?.name || 'Customer Home'}
            </h1>
          </div>
          <button
            onClick={handleLogout}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl transition-colors hover:opacity-85"
            style={{ color: 'var(--customer-muted)' }}
            aria-label="Log out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-lg space-y-5 px-4 py-5">
        <section className="overflow-hidden rounded-[1.75rem] shadow-xl" style={{ background: 'linear-gradient(135deg, var(--customer-primary) 0%, color-mix(in srgb, var(--customer-primary) 85%, black 15%) 60%, color-mix(in srgb, var(--customer-accent) 75%, var(--customer-primary) 25%) 100%)', color: 'var(--customer-on-primary)' }}>
          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-white/70">Welcome back</p>
            <h2 className="mt-1 font-fraunces text-3xl font-bold">
              {summaryLoading ? 'Loading…' : `Hi, ${firstName(summary?.customer_name)}`}
            </h2>
            <p className="mt-2 text-sm text-white/78">
              {summary?.cafe
                ? `You are connected to ${summary.cafe.name}. Browse the menu, track your order, and stay connected from one place.`
                : 'Scan a Swad Link table QR to unlock cafe-specific analytics, ordering, and active visit details.'}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Link href={menuHref} className="rounded-2xl bg-white/12 px-4 py-3 text-sm font-semibold transition-colors hover:bg-white/18">
                <span className="flex items-center gap-2"><UtensilsCrossed size={15} /> Browse Menu</span>
              </Link>
              {customerFeatures.loyalty && (
                <Link href="/customer/loyalty" className="rounded-2xl bg-white/12 px-4 py-3 text-sm font-semibold transition-colors hover:bg-white/18">
                  <span className="flex items-center gap-2"><Gift size={15} /> Rewards</span>
                </Link>
              )}
              <Link href="/customer/orders" className="rounded-2xl bg-white/12 px-4 py-3 text-sm font-semibold transition-colors hover:bg-white/18">
                <span className="flex items-center gap-2"><ReceiptText size={15} /> Order History</span>
              </Link>
              {summary?.active_order_id ? (
                <Link href={`/customer/track/${summary.active_order_id}`} className="rounded-2xl px-4 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90" style={{ backgroundColor: 'var(--customer-accent)', color: 'var(--customer-on-accent)' }}>
                  <span className="flex items-center gap-2"><Navigation size={15} /> Track Active Order</span>
                </Link>
              ) : (
                <div className="rounded-2xl bg-white/12 px-4 py-3 text-sm font-semibold text-white/72">
                  No active order
                </div>
              )}
            </div>
          </div>
        </section>

        {customerFeatures.loyalty && (
          <section className="grid grid-cols-2 gap-3">
            {[
              ['Current streak', analyticsLoading ? '…' : `${analytics?.current_streak ?? 0}`, 'Days with cafe check-ins'],
              ['Longest streak', analyticsLoading ? '…' : `${analytics?.longest_streak ?? 0}`, 'Best active-cafe run'],
              ['Total spend', analyticsLoading ? '…' : formatMoney(analytics?.total_spend), 'Paid orders in this cafe'],
              ['Average order', analyticsLoading ? '…' : formatMoney(analytics?.average_order_value), 'Typical paid order value'],
            ].map(([label, value, help]) => (
              <div key={label} className="rounded-[1.5rem] border p-4 shadow-sm" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--customer-muted)' }}>{label}</p>
                <p className="mt-2 font-fraunces text-3xl font-bold" style={{ color: 'var(--customer-text)' }}>{value}</p>
                <p className="text-xs" style={{ color: 'var(--customer-muted)' }}>{help}</p>
              </div>
            ))}
          </section>
        )}

        <section className="rounded-[1.5rem] border p-4 shadow-sm" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-fraunces text-lg font-bold" style={{ color: 'var(--customer-text)' }}>Customer analytics</h3>
              <p className="text-sm" style={{ color: 'var(--customer-muted)' }}>Useful stats for your current cafe visit history.</p>
            </div>
            <BarChart3 size={18} style={{ color: 'var(--customer-primary)' }} />
          </div>

          {!tableId ? (
            <div className="mt-4 rounded-2xl p-4 text-sm" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-text)' }}>
              Scan a Swad Link table QR to load cafe-specific analytics here.
            </div>
          ) : analyticsLoading ? (
            <div className="mt-4 space-y-3">
              <div className="h-24 animate-pulse rounded-2xl" style={{ backgroundColor: 'var(--customer-primary-soft)' }} />
              <div className="h-20 animate-pulse rounded-2xl" style={{ backgroundColor: 'var(--customer-primary-soft)' }} />
            </div>
          ) : analytics && analytics.total_orders > 0 ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--customer-primary-soft)' }}>
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--customer-muted)' }}>Highest order</p>
                  <p className="mt-1 text-lg font-bold" style={{ color: 'var(--customer-text)' }}>{formatMoney(analytics.highest_order_value)}</p>
                </div>
                <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--customer-primary-soft)' }}>
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--customer-muted)' }}>Lowest order</p>
                  <p className="mt-1 text-lg font-bold" style={{ color: 'var(--customer-text)' }}>{formatMoney(analytics.lowest_order_value)}</p>
                </div>
                <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--customer-primary-soft)' }}>
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--customer-muted)' }}>Check-ins</p>
                  <p className="mt-1 text-lg font-bold" style={{ color: 'var(--customer-text)' }}>{analytics.total_check_ins}</p>
                </div>
                <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--customer-primary-soft)' }}>
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--customer-muted)' }}>Last paid order</p>
                  <p className="mt-1 text-sm font-semibold" style={{ color: 'var(--customer-text)' }}>{formatDateTime(analytics.last_order_at)}</p>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-bold" style={{ color: 'var(--customer-text)' }}>Weekly spend</h4>
                  <span className="text-xs" style={{ color: 'var(--customer-muted)' }}>Last 6 weeks</span>
                </div>
                {analytics.chart.length === 0 ? (
                  <div className="rounded-2xl p-4 text-sm" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-muted)' }}>Paid orders will appear here once you complete them.</div>
                ) : (
                  <div className="space-y-3">
                    {analytics.chart.map((point) => (
                      <div key={point.label}>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-semibold" style={{ color: 'var(--customer-text)' }}>{point.label}</span>
                          <span style={{ color: 'var(--customer-muted)' }}>{point.orders} order{point.orders !== 1 ? 's' : ''} · {formatMoney(point.spend)}</span>
                        </div>
                        <div className="h-2 rounded-full" style={{ backgroundColor: 'var(--customer-primary-soft)' }}>
                          <div className="h-2 rounded-full" style={{ width: `${Math.max(8, (toNumber(point.spend) / chartMaxSpend) * 100)}%`, backgroundColor: 'var(--customer-accent)' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-bold" style={{ color: 'var(--customer-text)' }}>Most ordered items</h4>
                  <Sparkles size={15} style={{ color: 'var(--customer-accent)' }} />
                </div>
                {analytics.top_items.length === 0 ? (
                  <div className="rounded-2xl p-4 text-sm" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-muted)' }}>No item trends yet for this cafe.</div>
                ) : (
                  <div className="space-y-2">
                    {analytics.top_items.map((item) => (
                      <div key={item.menu_item_id} className="flex items-center justify-between rounded-2xl px-3 py-2.5" style={{ backgroundColor: 'var(--customer-primary-soft)' }}>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold" style={{ color: 'var(--customer-text)' }}>{item.name_en}</p>
                          <p className="text-xs" style={{ color: 'var(--customer-muted)' }}>{item.quantity} ordered</p>
                        </div>
                        <p className="shrink-0 text-sm font-bold" style={{ color: 'var(--customer-primary)' }}>{formatMoney(item.spend)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl p-4 text-sm" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-muted)' }}>
              You have no completed orders for this cafe yet. Place and complete a few orders to unlock spend and item trends.
            </div>
          )}
        </section>

        <section className="rounded-[1.5rem] border p-4 shadow-sm" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-fraunces text-lg font-bold" style={{ color: 'var(--customer-text)' }}>Recent orders</h3>
              <p className="text-sm" style={{ color: 'var(--customer-muted)' }}>Loyalty points are shown on each completed order.</p>
            </div>
            <Link href="/customer/orders" className="text-sm font-semibold" style={{ color: 'var(--customer-primary)' }}>See all</Link>
          </div>

          {ordersLoading ? (
            <div className="space-y-3">
              <div className="h-20 animate-pulse rounded-2xl" style={{ backgroundColor: 'var(--customer-primary-soft)' }} />
              <div className="h-20 animate-pulse rounded-2xl" style={{ backgroundColor: 'var(--customer-primary-soft)' }} />
            </div>
          ) : recentOrders.length === 0 ? (
            <div className="rounded-2xl p-4 text-sm" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-muted)' }}>Your recent orders will show up here after you place one.</div>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((order) => (
                <div key={order.id} className="rounded-[1.25rem] border p-3" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold" style={{ color: 'var(--customer-text)' }}>#{order.id.slice(0, 8).toUpperCase()}</p>
                      <p className="text-xs" style={{ color: 'var(--customer-muted)' }}>{order.items.length} item{order.items.length !== 1 ? 's' : ''} · {formatMoney(order.grand_total)}</p>
                    </div>
                    <span className="rounded-full px-2.5 py-1 text-xs font-bold capitalize" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-primary)' }}>{order.status}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                    <span className="rounded-xl px-2.5 py-1 font-semibold" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-primary)' }}>
                      +{order.loyalty_points_earned} pts earned
                    </span>
                    <Link href={`/customer/track/${order.id}`} className="font-semibold" style={{ color: 'var(--customer-primary)' }}>
                      View order
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {summary?.cafe && (
          <section className="overflow-hidden rounded-[1.5rem] border shadow-sm" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
            {summary.cafe.image_url && (
              <div className="relative h-36 w-full">
                <Image
                  src={summary.cafe.image_url}
                  alt={summary.cafe.name}
                  fill
                  sizes="100vw"
                  className="object-cover"
                />
              </div>
            )}
            <div className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-fraunces text-xl font-bold" style={{ color: 'var(--customer-text)' }}>{summary.cafe.name}</h3>
                  {summary.cafe.description && (
                    <p className="mt-1 text-sm" style={{ color: 'var(--customer-muted)' }}>{summary.cafe.description}</p>
                  )}
                </div>
                {summary.cafe.logo_url && (
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border bg-white" style={{ borderColor: 'var(--customer-border)' }}>
                    <Image src={summary.cafe.logo_url} alt={`${summary.cafe.name} logo`} fill sizes="48px" className="object-contain p-1" />
                  </div>
                )}
              </div>
              {summary.cafe.address && (
                <p className="mt-3 flex items-center gap-1.5 text-xs" style={{ color: 'var(--customer-muted)' }}>
                  <MapPin size={12} style={{ color: 'var(--customer-accent)' }} />
                  {summary.cafe.address}
                </p>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
