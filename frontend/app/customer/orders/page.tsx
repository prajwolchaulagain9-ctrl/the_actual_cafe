'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Navigation, ReceiptText, RotateCcw, ShoppingBag, Star } from 'lucide-react';
import { LoadingSkeleton, PriceTag, StatusBadge } from '@/components/shared';
import { listMyOrders, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { useCartStore } from '@/store/cartStore';
import { getScanSession } from '@/lib/qrSession';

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

export default function CustomerOrdersPage() {
  const router = useRouter();
  const { addItem, clearCart, setContext } = useCartStore();

  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [filter, setFilter] = useState<OrderStatus | 'all' | 'active'>('all');
  const [loading, setLoading] = useState(true);

  const handleReorder = (order: OrderResponse) => {
    clearCart();
    const session = getScanSession();
    setContext({ tableId: session?.tableId ?? null, qrToken: session?.qrToken ?? null });
    for (const item of order.items) {
      addItem({
        id: item.menu_item_id,
        name: item.name_en ?? 'Item',
        price: Number(item.unit_price ?? 0),
        image: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=400',
        description: '',
        category: '',
      }, item.quantity);
    }
    const dest = session ? `/customer/tables/${session.tableId}/menu` : '/customer/menu';
    router.push(dest);
  };

  useEffect(() => {
    listMyOrders()
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  const visibleOrders = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') return orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
    return orders.filter((o) => o.status === filter);
  }, [filter, orders]);

  return (
    <main className="min-h-screen bg-paper font-jakarta">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-border">
        <div className="max-w-lg mx-auto h-14 px-4 flex items-center gap-3">
          <div className="w-8 h-8 bg-saffron-light rounded-xl flex items-center justify-center shrink-0">
            <ReceiptText size={16} className="text-saffron" />
          </div>
          <h1 className="font-fraunces text-lg font-bold text-ink">Your Orders</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-5 pb-4">
        {/* Filter pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 mb-5 scrollbar-none">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              onClick={() => setFilter(item.value)}
              className={`min-h-9 px-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
                filter === item.value
                  ? 'bg-saffron text-white'
                  : 'bg-paper border border-border text-ink-soft hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            <LoadingSkeleton variant="card" />
            <LoadingSkeleton variant="card" />
            <LoadingSkeleton variant="card" />
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-14 h-14 rounded-2xl bg-saffron-light flex items-center justify-center mb-4">
              <ReceiptText size={26} className="text-saffron" />
            </div>
            <h2 className="font-fraunces text-xl font-bold text-ink mb-1">No orders yet</h2>
            <p className="text-ink-soft text-sm max-w-xs mb-6">
              Your orders will appear here once you place one.
            </p>
            <button
              onClick={() => router.push('/customer/menu')}
              className="bg-saffron text-white rounded-xl px-5 py-2.5 font-semibold flex items-center gap-2 text-sm"
            >
              <ShoppingBag size={16} />
              Browse Menu
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleOrders.map((order) => {
              const active = ACTIVE_STATUSES.includes(order.status);
              const reviewEligible = ['served', 'billed', 'completed'].includes(order.status);
              return (
                <div
                  key={order.id}
                  className="bg-paper border border-border rounded-2xl p-4 shadow-card"
                >
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <p className="font-fraunces font-bold text-base text-ink leading-tight">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </p>
                      <p className="text-xs text-ink-soft mt-0.5 flex items-center gap-1">
                        <Clock size={10} />
                        {formatDate(order.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>

                  {/* Items */}
                  <div className="space-y-1.5 mb-3">
                    {order.items.slice(0, 3).map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 w-5 h-5 rounded-md bg-saffron-light text-saffron text-[10px] font-bold flex items-center justify-center">
                            {item.quantity}
                          </span>
                          <span className="text-sm text-ink truncate">
                            {item.name_en ?? item.menu_item_id}
                          </span>
                        </div>
                        {item.unit_price != null && (
                          <PriceTag
                            amount={Number(item.unit_price) * item.quantity}
                            className="text-xs text-ink-soft shrink-0"
                          />
                        )}
                      </div>
                    ))}
                    {order.items.length > 3 && (
                      <p className="text-xs text-ink-soft">
                        +{order.items.length - 3} more item{order.items.length - 3 !== 1 ? 's' : ''}
                      </p>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="border-t border-border pt-3 flex items-center justify-between gap-2">
                    <PriceTag
                      amount={Number(order.grand_total)}
                      className="font-fraunces text-base font-bold text-saffron"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleReorder(order)}
                        className="flex items-center gap-1.5 border border-border text-ink-soft rounded-xl px-3 py-2 text-sm font-semibold hover:bg-paper-dark transition-colors"
                      >
                        <RotateCcw size={13} />
                        Reorder
                      </button>
                      {(active || reviewEligible) && (
                        <Link
                          href={`/customer/track/${order.id}`}
                          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold ${
                            reviewEligible ? 'bg-forest text-white' : 'bg-saffron text-white'
                          }`}
                        >
                          {reviewEligible ? <Star size={13} /> : <Navigation size={13} />}
                          {reviewEligible ? 'Review' : 'Track'}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
