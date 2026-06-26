'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Clock, MapPin, Navigation, ReceiptText, ShoppingBag } from 'lucide-react';
import CustomerAccountNav from '@/components/customer/CustomerAccountNav';
import { LoadingSkeleton, PriceTag, StatusBadge } from '@/components/shared';
import { getMe } from '@/lib/services/authService';
import { listMyOrders, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { useCartStore } from '@/store/cartStore';

const FILTERS: Array<{ label: string; value: OrderStatus | 'all' | 'active' }> = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Ready', value: 'ready' },
  { label: 'Served', value: 'served' },
];

const ACTIVE_STATUSES = ['pending', 'confirmed', 'preparing'];

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function isActiveOrder(status: string): boolean {
  return ACTIVE_STATUSES.includes(status);
}

export default function CustomerOrdersPage() {
  const router = useRouter();
  const { lastOrderId } = useCartStore();
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrderStatus | 'all' | 'active'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getMe().then((user) => (user.role === 'customer' ? user.name : null)).catch(() => null),
      listMyOrders().catch(() => []),
    ])
      .then(([name, rows]) => {
        setCustomerName(name);
        setOrders(rows);
      })
      .finally(() => setLoading(false));
  }, []);

  const visibleOrders = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') {
      return orders.filter((order) => ACTIVE_STATUSES.includes(order.status));
    }
    return orders.filter((order) => order.status === filter);
  }, [filter, orders]);

  return (
    <main className="min-h-screen bg-paper">
      {/* Top nav bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-border">
        <div className="max-w-5xl mx-auto min-h-16 px-4 py-2 flex items-center justify-between gap-3">
          <Link
            href="/customer/dashboard"
            className="min-h-11 min-w-11 rounded-xl border border-border bg-white text-ink flex items-center justify-center hover:bg-paper-dark transition-colors"
            aria-label="Back to dashboard"
          >
            <ChevronLeft size={20} />
          </Link>
          <CustomerAccountNav customerName={customerName} lastOrderId={lastOrderId} />
        </div>
      </header>

      {/* Page header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-white">
        <div className="max-w-5xl mx-auto flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">
              Customer Portal
            </p>
            <h1 className="font-fraunces text-2xl font-bold text-ink">Your Orders</h1>
            <p className="text-ink-soft text-sm mt-1">Track live orders and review your cafe visits.</p>
          </div>
          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-saffron-light flex items-center justify-center">
            <ReceiptText size={20} className="text-saffron" />
          </div>
        </div>
      </div>

      <section className="max-w-5xl mx-auto px-4 md:px-8 py-6">
        {/* Filter pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 mb-6 scrollbar-none">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              onClick={() => setFilter(item.value)}
              className={`min-h-9 px-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
                filter === item.value
                  ? 'bg-saffron text-white shadow-sm'
                  : 'bg-white text-ink-soft border border-border hover:bg-paper-dark hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid gap-4">
            <LoadingSkeleton variant="card" />
            <LoadingSkeleton variant="card" />
            <LoadingSkeleton variant="card" />
          </div>
        ) : visibleOrders.length === 0 ? (
          /* ── Empty state ── */
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-saffron-light flex items-center justify-center mb-4">
              <ReceiptText size={28} className="text-saffron" />
            </div>
            <h2 className="font-fraunces text-xl font-bold text-ink mb-1">No orders yet</h2>
            <p className="text-ink-soft text-sm max-w-xs mb-6">
              Your completed and active orders will show up here once you place one.
            </p>
            <button
              onClick={() => router.push('/customer/dashboard#cafes')}
              className="bg-saffron text-white rounded-xl px-5 py-2.5 font-semibold hover:bg-saffron-dark transition-colors inline-flex items-center gap-2"
            >
              <ShoppingBag size={16} />
              Browse Menu
            </button>
          </div>
        ) : (
          /* ── Order cards ── */
          <div className="grid gap-4">
            {visibleOrders.map((order) => {
              const active = isActiveOrder(order.status);
              return (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-border shadow-card p-5 hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200"
                >
                  {/* Card header: order number + date + status badge */}
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-0.5">
                        Order
                      </p>
                      <h2 className="font-fraunces text-lg font-bold text-ink leading-tight">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </h2>
                      <p className="text-xs text-ink-soft mt-0.5 flex items-center gap-1">
                        <Clock size={11} />
                        {formatDate(order.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>

                  {/* Divider */}
                  <div className="border-t border-border mb-4" />

                  {/* Item list */}
                  <ul className="space-y-2 mb-4">
                    {order.items.map((item, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex-shrink-0 w-5 h-5 rounded-md bg-saffron-light text-saffron text-[10px] font-bold flex items-center justify-center">
                            {item.quantity}
                          </span>
                          <span className="text-sm text-ink truncate font-medium">
                            {item.menu_item_name ?? item.menu_item_id}
                          </span>
                        </div>
                        {item.unit_price != null && (
                          <PriceTag
                            amount={Number(item.unit_price) * item.quantity}
                            className="text-xs text-ink-soft flex-shrink-0"
                          />
                        )}
                      </li>
                    ))}
                  </ul>

                  {/* Divider */}
                  <div className="border-t border-border mb-4" />

                  {/* Footer: order type + total + track button */}
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1 text-xs text-ink-soft">
                        <MapPin size={12} />
                        <span className="capitalize">{order.order_type.replace('_', ' ')}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">
                          Total
                        </span>
                        <PriceTag
                          amount={Number(order.grand_total)}
                          className="font-fraunces text-base font-bold text-saffron"
                        />
                      </div>
                    </div>

                    {active && (
                      <Link
                        href={`/menu/track/${order.id}`}
                        className="inline-flex items-center gap-1.5 bg-saffron text-white rounded-xl px-4 py-2 text-sm font-semibold hover:bg-saffron-dark transition-colors"
                      >
                        <Navigation size={14} />
                        Track Order
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
