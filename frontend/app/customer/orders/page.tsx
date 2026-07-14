'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Navigation, ReceiptText, RotateCcw, ShoppingBag, Star } from 'lucide-react';
import { LoadingSkeleton, Modal, PriceTag, StatusBadge, Toast, type ToastType } from '@/components/shared';
import { listMyOrders, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { createReview } from '@/lib/services/reviewService';
import { useCartStore } from '@/store/cartStore';
import { useCustomerPortal } from '@/components/customer/CustomerPortalProvider';
import { getScanSession } from '@/lib/qrSession';

const FILTERS: Array<{ label: string; value: OrderStatus | 'all' | 'active' }> = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Completed', value: 'completed' },
];

const ACTIVE_STATUSES = ['pending', 'confirmed', 'preparing', 'ready', 'served', 'billed'];
const REVIEW_ELIGIBLE_STATUSES = ['served', 'billed', 'completed'];

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function extractErrorMessage(error: unknown): string {
  const response = (error as { response?: { data?: { detail?: string | { message?: string }; error?: { message?: string } } } })?.response?.data;
  const detail = response?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (response?.error?.message) return response.error.message;
  return 'Could not submit review. Please try again.';
}

export default function CustomerOrdersPage() {
  const router = useRouter();
  const { addItem, clearCart, setContext } = useCartStore();
  const { customerFeatures, themeStyle } = useCustomerPortal();

  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [filter, setFilter] = useState<OrderStatus | 'all' | 'active'>('all');
  const [loading, setLoading] = useState(true);
  const [reviewOrder, setReviewOrder] = useState<OrderResponse | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);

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
    const destination = session ? `/customer/tables/${session.tableId}/menu` : '/customer/menu';
    router.push(destination);
  };

  useEffect(() => {
    listMyOrders()
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  const visibleOrders = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') return orders.filter((order) => ACTIVE_STATUSES.includes(order.status));
    if (filter === 'completed') return orders.filter((order) => order.status === 'completed');
    return orders.filter((order) => order.status === filter);
  }, [filter, orders]);

  const closeReviewModal = () => {
    setReviewOrder(null);
    setReviewRating(5);
    setReviewText('');
    setReviewError(null);
  };

  const submitReview = async () => {
    if (!reviewOrder || reviewText.trim().length < 3 || reviewSubmitting) return;
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      const review = await createReview({
        order_id: reviewOrder.id,
        rating: reviewRating,
        comment: reviewText.trim(),
      });
      setOrders((current) => current.map((order) => (
        order.id === reviewOrder.id ? { ...order, review_id: review.id } : order
      )));
      closeReviewModal();
      setToast({ msg: 'Review submitted. Thank you.', type: 'success' });
    } catch (error: unknown) {
      const code = (error as { response?: { data?: { detail?: { code?: string } } } })?.response?.data?.detail?.code;
      if (code === 'REVIEW_EXISTS') {
        setOrders((current) => current.map((order) => (
          order.id === reviewOrder.id ? { ...order, review_id: order.review_id || 'existing' } : order
        )));
        closeReviewModal();
        setToast({ msg: 'This order has already been reviewed.', type: 'info' });
        return;
      }
      setReviewError(extractErrorMessage(error));
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen font-jakarta" style={themeStyle}>
      <header className="sticky top-0 z-30 border-b backdrop-blur-md" style={{ backgroundColor: 'var(--customer-surface)', borderBottomColor: 'var(--customer-border)' }}>
        <div className="max-w-lg mx-auto h-14 px-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-primary)' }}>
            <ReceiptText size={16} />
          </div>
          <h1 className="font-fraunces text-lg font-bold" style={{ color: 'var(--customer-text)' }}>Your Orders</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-5 pb-4">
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

        {loading ? (
          <div className="space-y-3">
            <LoadingSkeleton variant="card" />
            <LoadingSkeleton variant="card" />
            <LoadingSkeleton variant="card" />
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-primary)' }}>
              <ReceiptText size={26} />
            </div>
            <h2 className="font-fraunces text-xl font-bold mb-1" style={{ color: 'var(--customer-text)' }}>No orders yet</h2>
            <p className="text-sm max-w-xs mb-6" style={{ color: 'var(--customer-muted)' }}>
              Your orders will appear here once you place one.
            </p>
            <button
              onClick={() => router.push('/customer/menu')}
              className="rounded-xl px-5 py-2.5 font-semibold flex items-center gap-2 text-sm"
              style={{ backgroundColor: 'var(--customer-accent)', color: 'var(--customer-on-accent)' }}
            >
              <ShoppingBag size={16} />
              Browse Menu
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleOrders.map((order) => {
              const active = ACTIVE_STATUSES.includes(order.status);
              const reviewEligible = REVIEW_ELIGIBLE_STATUSES.includes(order.status);
              const alreadyReviewed = Boolean(order.review_id);
              return (
                <div
                  key={order.id}
                  className="bg-paper border border-border rounded-2xl p-4 shadow-card"
                >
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

                  <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-paper-dark px-3 py-2.5">
                    {customerFeatures.loyalty && Number(order.loyalty_points_earned) > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-forest/70">Loyalty earned</p>
                        <p className="text-sm font-bold text-forest">+{order.loyalty_points_earned} pts</p>
                      </div>
                    )}
                    <PriceTag
                      amount={Number(order.grand_total)}
                      className="font-fraunces text-base font-bold text-ink ml-auto"
                    />
                  </div>

                  <div className="border-t border-border pt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={() => handleReorder(order)}
                      className="flex items-center gap-1.5 border border-border text-ink-soft rounded-xl px-3 py-2 text-sm font-semibold hover:bg-paper-dark transition-colors"
                    >
                      <RotateCcw size={13} />
                      Reorder
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {active && (
                        <Link
                          href={`/customer/track/${order.id}`}
                          className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold bg-saffron text-white"
                        >
                          <Navigation size={13} />
                          Track
                        </Link>
                      )}

                      {customerFeatures.reviews && reviewEligible && !alreadyReviewed && (
                        <button
                          onClick={() => {
                            setReviewOrder(order);
                            setReviewRating(5);
                            setReviewText('');
                            setReviewError(null);
                          }}
                          className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold bg-forest text-white"
                        >
                          <Star size={13} />
                          Review
                        </button>
                      )}

                      {customerFeatures.reviews && reviewEligible && alreadyReviewed && (
                        <span className="rounded-xl bg-paper-dark px-3 py-2 text-sm font-semibold text-ink-soft">
                          Reviewed
                        </span>
                      )}

                      {!active && (
                        <Link
                          href={`/customer/track/${order.id}`}
                          className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold border border-border text-ink-soft hover:bg-paper-dark"
                        >
                          View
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

      {customerFeatures.reviews && (
        <Modal isOpen={Boolean(reviewOrder)} onClose={closeReviewModal} title="Review your order" size="sm">
        {reviewOrder && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-paper-dark p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Order</p>
              <p className="mt-1 font-semibold text-ink">#{reviewOrder.id.slice(0, 8).toUpperCase()}</p>
              <p className="mt-1 text-sm text-ink-soft">+{reviewOrder.loyalty_points_earned} points earned</p>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-ink">Rating</p>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setReviewRating(star)}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                      star <= reviewRating
                        ? 'border-turmeric bg-turmeric-light text-turmeric'
                        : 'border-border bg-white text-ink-soft'
                    }`}
                    aria-label={`${star} stars`}
                  >
                    <Star size={18} className={star <= reviewRating ? 'fill-current' : ''} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="review-comment" className="mb-2 block text-sm font-semibold text-ink">
                Comment
              </label>
              <textarea
                id="review-comment"
                value={reviewText}
                onChange={(event) => setReviewText(event.target.value)}
                placeholder="Tell the cafe what stood out."
                maxLength={500}
                className="min-h-28 w-full rounded-xl border border-border bg-white p-3 text-base outline-none focus:border-saffron"
              />
              {reviewError && <p className="mt-2 text-xs font-semibold text-crimson">{reviewError}</p>}
            </div>

            <div className="flex gap-3">
              <button
                onClick={closeReviewModal}
                className="h-11 flex-1 rounded-xl border border-border font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                onClick={submitReview}
                disabled={reviewSubmitting || reviewText.trim().length < 3}
                className="h-11 flex-1 rounded-xl bg-forest font-semibold text-white disabled:opacity-60"
              >
                {reviewSubmitting ? 'Submitting…' : 'Submit'}
              </button>
            </div>
          </div>
        )}
      </Modal>
      )}

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </main>
  );
}
