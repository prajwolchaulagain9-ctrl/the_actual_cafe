'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Clock, ReceiptText } from 'lucide-react';
import CustomerAccountNav from '@/components/customer/CustomerAccountNav';
import { EmptyState, LoadingSkeleton, PriceTag, StatusBadge } from '@/components/shared';
import { getMe } from '@/lib/services/authService';
import { listMyOrders, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { useCartStore } from '@/store/cartStore';

const FILTERS: Array<{ label: string; value: OrderStatus | 'all' | 'active' }> = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Ready', value: 'ready' },
  { label: 'Served', value: 'served' },
];

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function itemSummary(order: OrderResponse): string {
  const count = order.items.reduce((total, item) => total + item.quantity, 0);
  return `${count} item${count === 1 ? '' : 's'}`;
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
      return orders.filter((order) => ['pending', 'confirmed', 'preparing'].includes(order.status));
    }
    return orders.filter((order) => order.status === filter);
  }, [filter, orders]);

  return (
    <main className="min-h-screen bg-paper">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-border">
        <div className="max-w-5xl mx-auto min-h-16 px-4 py-2 flex items-center justify-between gap-3">
          <Link href="/customer/dashboard" className="min-h-11 min-w-11 rounded-lg border border-border bg-white text-ink flex items-center justify-center" aria-label="Back to dashboard">
            <ChevronLeft size={20} />
          </Link>
          <CustomerAccountNav customerName={customerName} lastOrderId={lastOrderId} />
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-4 py-6">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-sm font-semibold text-saffron uppercase">Customer orders</p>
            <h1 className="font-fraunces text-3xl font-semibold text-ink mt-1">Order history</h1>
            <p className="text-sm text-ink-soft mt-2">Track live orders and review previous cafe visits.</p>
          </div>
          <ReceiptText size={28} className="text-forest mt-1" />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-3 mb-4">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              onClick={() => setFilter(item.value)}
              className={`min-h-11 px-4 rounded-pill text-sm font-semibold whitespace-nowrap ${filter === item.value ? 'bg-saffron text-white' : 'bg-white text-ink-soft border border-border'}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid gap-3">
            <LoadingSkeleton variant="card" />
            <LoadingSkeleton variant="card" />
          </div>
        ) : visibleOrders.length === 0 ? (
          <EmptyState icon="CP" title="No orders found" subtitle="Your completed and active orders will appear here." actionLabel="Choose a cafe" onAction={() => router.push('/customer/dashboard#cafes')} />
        ) : (
          <div className="grid gap-3">
            {visibleOrders.map((order) => (
              <Link key={order.id} href={`/menu/track/${order.id}`} className="bg-white border border-border rounded-lg p-4 shadow-card hover:shadow-elevated transition-shadow">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-wide text-ink-soft">Order</p>
                    <h2 className="font-jakarta font-bold text-ink truncate">#{order.id.slice(0, 8)}</h2>
                  </div>
                  <StatusBadge status={order.status} />
                </div>
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div>
                    <p className="text-ink-soft">Items</p>
                    <p className="font-semibold text-ink">{itemSummary(order)}</p>
                  </div>
                  <div>
                    <p className="text-ink-soft">Total</p>
                    <PriceTag amount={Number(order.grand_total)} className="font-semibold text-ink" />
                  </div>
                  <div>
                    <p className="text-ink-soft">Type</p>
                    <p className="font-semibold text-ink capitalize">{order.order_type.replace('_', ' ')}</p>
                  </div>
                  <div>
                    <p className="text-ink-soft flex items-center gap-1"><Clock size={13} /> Placed</p>
                    <p className="font-semibold text-ink">{formatDate(order.created_at)}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
