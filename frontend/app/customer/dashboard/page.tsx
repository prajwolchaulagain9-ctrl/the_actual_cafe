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
  const { summary, loading: summaryLoading, tableId } = useCustomerPortal();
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
    <main className="min-h-screen bg-paper font-jakarta">
      <header className="sticky top-0 z-30 border-b border-border bg-white">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-saffron">Swad Link</p>
            <h1 className="truncate font-fraunces text-lg font-bold text-ink">
              {summary?.cafe?.name || 'Customer Home'}
            </h1>
          </div>
          <button
            onClick={handleLogout}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-paper-dark hover:text-ink"
            aria-label="Log out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-lg space-y-5 px-4 py-5">
        <section className="rounded-3xl bg-ink p-5 text-white shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-white/65">Welcome back</p>
          <h2 className="mt-1 font-fraunces text-3xl font-bold">
            {summaryLoading ? 'Loading…' : `Hi, ${firstName(summary?.customer_name)}`}
          </h2>
          <p className="mt-2 text-sm text-white/75">
            {summary?.cafe
              ? `You are connected to ${summary.cafe.name}. Browse the menu, track your order, and use your rewards from one place.`
              : 'Scan a Swad Link table QR to unlock cafe-specific analytics, ordering, and active visit details.'}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <Link href={menuHref} className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold transition-colors hover:bg-white/15">
              <span className="flex items-center gap-2"><UtensilsCrossed size={15} /> Browse Menu</span>
            </Link>
            <Link href="/customer/loyalty" className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold transition-colors hover:bg-white/15">
              <span className="flex items-center gap-2"><Gift size={15} /> Rewards</span>
            </Link>
            <Link href="/customer/orders" className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold transition-colors hover:bg-white/15">
              <span className="flex items-center gap-2"><ReceiptText size={15} /> Order History</span>
            </Link>
            {summary?.active_order_id ? (
              <Link href={`/customer/track/${summary.active_order_id}`} className="rounded-2xl bg-saffron px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-saffron-dark">
                <span className="flex items-center gap-2"><Navigation size={15} /> Track Active Order</span>
              </Link>
            ) : (
              <div className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold text-white/70">
                No active order
              </div>
            )}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-border bg-white p-4 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Current streak</p>
            <p className="mt-2 font-fraunces text-3xl font-bold text-ink">
              {analyticsLoading ? '…' : analytics?.current_streak ?? 0}
            </p>
            <p className="text-xs text-ink-soft">Days with cafe check-ins</p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Longest streak</p>
            <p className="mt-2 font-fraunces text-3xl font-bold text-ink">
              {analyticsLoading ? '…' : analytics?.longest_streak ?? 0}
            </p>
            <p className="text-xs text-ink-soft">Best active-cafe run</p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Total spend</p>
            <p className="mt-2 font-fraunces text-2xl font-bold text-ink">
              {analyticsLoading ? '…' : formatMoney(analytics?.total_spend)}
            </p>
            <p className="text-xs text-ink-soft">Paid orders in this cafe</p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4 shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Average order</p>
            <p className="mt-2 font-fraunces text-2xl font-bold text-ink">
              {analyticsLoading ? '…' : formatMoney(analytics?.average_order_value)}
            </p>
            <p className="text-xs text-ink-soft">Typical paid order value</p>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-white p-4 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-fraunces text-lg font-bold text-ink">Customer analytics</h3>
              <p className="text-sm text-ink-soft">Useful stats for your current cafe visit history.</p>
            </div>
            <BarChart3 size={18} className="text-saffron" />
          </div>

          {!tableId ? (
            <div className="mt-4 rounded-2xl bg-paper-dark p-4 text-sm text-ink-soft">
              Scan a Swad Link table QR to load cafe-specific analytics here.
            </div>
          ) : analyticsLoading ? (
            <div className="mt-4 space-y-3">
              <div className="h-24 animate-pulse rounded-2xl bg-paper-dark" />
              <div className="h-20 animate-pulse rounded-2xl bg-paper-dark" />
            </div>
          ) : analytics && analytics.total_orders > 0 ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-paper-dark p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Highest order</p>
                  <p className="mt-1 text-lg font-bold text-ink">{formatMoney(analytics.highest_order_value)}</p>
                </div>
                <div className="rounded-2xl bg-paper-dark p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Lowest order</p>
                  <p className="mt-1 text-lg font-bold text-ink">{formatMoney(analytics.lowest_order_value)}</p>
                </div>
                <div className="rounded-2xl bg-paper-dark p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Check-ins</p>
                  <p className="mt-1 text-lg font-bold text-ink">{analytics.total_check_ins}</p>
                </div>
                <div className="rounded-2xl bg-paper-dark p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Last paid order</p>
                  <p className="mt-1 text-sm font-semibold text-ink">{formatDateTime(analytics.last_order_at)}</p>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-ink">Weekly spend</h4>
                  <span className="text-xs text-ink-soft">Last 6 weeks</span>
                </div>
                {analytics.chart.length === 0 ? (
                  <div className="rounded-2xl bg-paper-dark p-4 text-sm text-ink-soft">Paid orders will appear here once you complete them.</div>
                ) : (
                  <div className="space-y-3">
                    {analytics.chart.map((point) => (
                      <div key={point.label}>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-semibold text-ink">{point.label}</span>
                          <span className="text-ink-soft">{point.orders} order{point.orders !== 1 ? 's' : ''} · {formatMoney(point.spend)}</span>
                        </div>
                        <div className="h-2 rounded-full bg-paper-dark">
                          <div
                            className="h-2 rounded-full bg-saffron"
                            style={{ width: `${Math.max(8, (toNumber(point.spend) / chartMaxSpend) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-bold text-ink">Most ordered items</h4>
                  <Sparkles size={15} className="text-saffron" />
                </div>
                {analytics.top_items.length === 0 ? (
                  <div className="rounded-2xl bg-paper-dark p-4 text-sm text-ink-soft">No item trends yet for this cafe.</div>
                ) : (
                  <div className="space-y-2">
                    {analytics.top_items.map((item) => (
                      <div key={item.menu_item_id} className="flex items-center justify-between rounded-2xl bg-paper-dark px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{item.name_en}</p>
                          <p className="text-xs text-ink-soft">{item.quantity} ordered</p>
                        </div>
                        <p className="shrink-0 text-sm font-bold text-saffron">{formatMoney(item.spend)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl bg-paper-dark p-4 text-sm text-ink-soft">
              You have no completed orders for this cafe yet. Place and complete a few orders to unlock spend and item trends.
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-fraunces text-lg font-bold text-ink">Recent orders</h3>
              <p className="text-sm text-ink-soft">Points earned are shown on each completed order.</p>
            </div>
            <Link href="/customer/orders" className="text-sm font-semibold text-saffron">See all</Link>
          </div>

          {ordersLoading ? (
            <div className="space-y-3">
              <div className="h-20 animate-pulse rounded-2xl bg-paper-dark" />
              <div className="h-20 animate-pulse rounded-2xl bg-paper-dark" />
            </div>
          ) : recentOrders.length === 0 ? (
            <div className="rounded-2xl bg-paper-dark p-4 text-sm text-ink-soft">Your recent orders will show up here after you place one.</div>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((order) => (
                <div key={order.id} className="rounded-2xl border border-border bg-paper p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-ink">#{order.id.slice(0, 8).toUpperCase()}</p>
                      <p className="text-xs text-ink-soft">{order.items.length} item{order.items.length !== 1 ? 's' : ''} · {formatMoney(order.grand_total)}</p>
                    </div>
                    <span className="rounded-full bg-saffron-light px-2.5 py-1 text-xs font-bold capitalize text-saffron">{order.status}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                    <span className="rounded-xl bg-forest-light px-2.5 py-1 font-semibold text-forest">
                      +{order.loyalty_points_earned} pts earned
                    </span>
                    <Link href={`/customer/track/${order.id}`} className="font-semibold text-saffron">
                      View order
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {summary?.cafe && (
          <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-card">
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
                  <h3 className="truncate font-fraunces text-xl font-bold text-ink">{summary.cafe.name}</h3>
                  {summary.cafe.description && (
                    <p className="mt-1 text-sm text-ink-soft">{summary.cafe.description}</p>
                  )}
                </div>
                {summary.cafe.logo_url && (
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-border bg-white">
                    <Image src={summary.cafe.logo_url} alt={`${summary.cafe.name} logo`} fill sizes="48px" className="object-contain p-1" />
                  </div>
                )}
              </div>
              {summary.cafe.address && (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-soft">
                  <MapPin size={12} className="text-saffron" />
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
