'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, CheckCircle2, Clock, Loader2, Bell, MessageSquare } from 'lucide-react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { io } from 'socket.io-client';
import { EmptyState, PriceTag, StatusBadge, Toast, type ToastType } from '@/components/shared';
import { getExistingGuestSessionId, getQrContext } from '@/lib/customerSession';
import { createReview } from '@/lib/services/reviewService';
import { getMe } from '@/lib/services/authService';
import { getMyOrder, getGuestOrder, callWaiter, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { useCartStore } from '@/store/cartStore';
import { useCustomerPortal } from '@/components/customer/CustomerPortalProvider';

const stages = [
  { id: 'pending', label: 'Order Placed', icon: CheckCircle2 },
  { id: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { id: 'preparing', label: 'Being Prepared', icon: Loader2 },
  { id: 'ready', label: 'Ready to Serve', icon: Clock },
  { id: 'served', label: 'Served', icon: CheckCircle2 },
];

const stageByStatus: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  preparing: 2,
  ready: 3,
  served: 4,
  billed: 4,
  completed: 4,
  cancelled: 0,
};

function extractReviewError(error: unknown): { message: string; code?: string } {
  const detail = (error as { response?: { data?: { detail?: string | { message?: string; code?: string } } } })?.response?.data?.detail;
  if (typeof detail === 'string') return { message: detail };
  if (detail?.message) return { message: detail.message, code: detail.code };
  return { message: 'Could not submit review. Please try again.' };
}

export default function TrackPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { setContext, setLastOrderId } = useCartStore();
  const { customerFeatures, themeStyle } = useCustomerPortal();
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeStage, setActiveStage] = useState(0);
  const [callCooldown, setCallCooldown] = useState(0);
  const [callingWaiter, setCallingWaiter] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoggedInCustomer, setIsLoggedInCustomer] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const hasLoadedOrderRef = useRef(false);
  const didConfettiRef = useRef(false);

  const loadOrder = useCallback(() => {
    if (!authChecked) return;
    const guestSessionId = getExistingGuestSessionId();
    const load = isLoggedInCustomer || !guestSessionId
      ? getMyOrder(params.id)
      : getGuestOrder(params.id, guestSessionId);

    load
      .then((row) => {
        setError(null);
        setOrder(row);
        setContext({ tableId: row.table_id });
        setLastOrderId(row.id);
        const stage = stageByStatus[row.status] ?? 0;
        setActiveStage(stage);
        hasLoadedOrderRef.current = true;
        if (stage >= 4 && !didConfettiRef.current) {
          didConfettiRef.current = true;
          confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ['#92400E', '#B45309', '#15803D'] });
        }
      })
      .catch((err: unknown) => {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (!hasLoadedOrderRef.current) {
          setError(status === 404 ? 'This order could not be found.' : 'We could not load this order. Please sign in or use the same browser that placed the QR order.');
        }
      })
      .finally(() => setLoading(false));
  }, [params.id, authChecked, isLoggedInCustomer, setContext, setLastOrderId]);

  useEffect(() => {
    getMe()
      .then((user) => setIsLoggedInCustomer(user.role === 'customer'))
      .catch(() => setIsLoggedInCustomer(false))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    if (!authChecked) return;
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || (typeof window !== 'undefined' && window.location.protocol === 'https:' ? '/api/v1' : 'http://localhost:8000');
    const guestSessionId = getExistingGuestSessionId();
    const qrContext = getQrContext();
    const socket = io(socketUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      withCredentials: true,
      reconnectionAttempts: 5,
      auth: !isLoggedInCustomer && qrContext?.qrToken
        ? { qr_token: qrContext.qrToken, guest_session_id: guestSessionId }
        : undefined,
    });
    socket.on('order:status', (event: { order_id?: string | null }) => {
      if (!event.order_id || event.order_id === params.id) {
        loadOrder();
      }
    });
    return () => {
      socket.disconnect();
    };
  }, [authChecked, isLoggedInCustomer, loadOrder, params.id]);

  useEffect(() => {
    const interval = setInterval(loadOrder, 15_000);
    return () => clearInterval(interval);
  }, [loadOrder]);

  useEffect(() => {
    if (callCooldown > 0) {
      const t = setTimeout(() => setCallCooldown((c) => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [callCooldown]);

  const handleCallWaiter = async () => {
    if (callCooldown > 0 || callingWaiter) return;
    setCallingWaiter(true);
    try {
      await callWaiter(params.id, isLoggedInCustomer ? undefined : getExistingGuestSessionId() || undefined);
      setCallCooldown(120);
      setToast({ msg: 'Waiter notified. Someone will be with you shortly.', type: 'success' });
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 429) {
        setCallCooldown(120);
        setToast({ msg: 'Waiter is already on the way.', type: 'success' });
      } else {
        setToast({ msg: 'Could not reach waiter. Please try again.', type: 'error' });
      }
    } finally {
      setCallingWaiter(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const submitReview = async () => {
    if (!order || !reviewText.trim() || !isLoggedInCustomer || reviewing || order.review_id) return;
    setReviewing(true);
    try {
      const review = await createReview({ order_id: order.id, rating: reviewRating, comment: reviewText.trim() });
      setOrder((current) => current ? { ...current, review_id: review.id } : current);
      setReviewText('');
      setToast({ msg: 'Review submitted. Thank you.', type: 'success' });
    } catch (err: unknown) {
      const { message, code } = extractReviewError(err);
      if (code === 'REVIEW_EXISTS') {
        setOrder((current) => current ? { ...current, review_id: current.review_id || 'existing' } : current);
        setToast({ msg: 'Review already submitted for this order.', type: 'info' });
      } else {
        setToast({ msg: message, type: 'error' });
      }
    } finally {
      setReviewing(false);
    }
  };

  if (!loading && error && !order) {
    return (
      <div className="min-h-full bg-paper p-6">
        <EmptyState icon="SL" title="Order unavailable" subtitle={error} actionLabel="Choose a cafe" onAction={() => router.push('/customer/dashboard#cafes')} />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full pb-24" style={themeStyle}>
      <div className="h-14 px-4 flex items-center border-b backdrop-blur-md sticky top-0 z-30" style={{ backgroundColor: 'var(--customer-surface)', borderBottomColor: 'var(--customer-border)' }}>
        <button onClick={() => router.back()} className="p-2 -ml-2" style={{ color: 'var(--customer-muted)' }}>
          <ChevronLeft size={24} />
        </button>
        <h1 className="font-fraunces text-xl font-semibold ml-2" style={{ color: 'var(--customer-text)' }}>
          Order #{params.id.slice(0, 8)}
        </h1>
        {!loading && (
          <span className="ml-auto text-xs" style={{ color: 'var(--customer-muted)' }}>Live updates every 15s</span>
        )}
      </div>

      <div className="p-6">
        <div className="mb-4 rounded-2xl border p-4" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wide" style={{ color: 'var(--customer-muted)' }}>Tracking</p>
              <h2 className="text-lg font-semibold" style={{ color: 'var(--customer-text)' }}>Order #{params.id.slice(0, 8)}</h2>
              {order?.table_name && (
                <p className="text-sm mt-0.5" style={{ color: 'var(--customer-muted)' }}>Table: {order.table_name}</p>
              )}
            </div>
            <StatusBadge status={order?.status || 'pending'} />
          </div>
          {loading && (
            <p className="mt-2 text-sm text-ink-soft flex items-center gap-1.5">
              <Loader2 size={14} className="animate-spin" /> Loading live order details...
            </p>
          )}
        </div>

        <div className="bg-paper rounded-2xl shadow-sm border border-border p-6 mb-6">
          <div className="relative pl-6">
            <div className="absolute left-3 top-2 bottom-6 w-0.5 bg-border-strong" />

            {stages.map((stage, idx) => {
              const isActive = idx === activeStage;
              const isPast = idx < activeStage;

              let colorClass = 'text-ink-soft bg-paper-dark border-border';
              if (isPast) colorClass = 'text-forest bg-forest-light border-forest';
              if (isActive) colorClass = 'text-saffron bg-saffron-light border-saffron';

              return (
                <div key={stage.id} className="relative mb-8 last:mb-0">
                  <div className={`absolute -left-[35px] w-6 h-6 rounded-full border-2 flex items-center justify-center bg-paper z-10 ${colorClass}`}>
                    {isActive && stage.id === 'preparing' ? (
                      <stage.icon size={12} className="animate-spin text-saffron" />
                    ) : (
                      isPast ? <CheckCircle2 size={12} className="text-forest" /> : <div className="w-1.5 h-1.5 rounded-full bg-current" />
                    )}
                  </div>

                  {isActive && (
                    <motion.div
                      layoutId="pulse"
                      className="absolute -left-[35px] w-6 h-6 rounded-full bg-saffron opacity-20 animate-ping z-0"
                    />
                  )}

                  <h3 className={`font-semibold ${isActive ? 'text-saffron text-lg' : isPast ? 'text-forest text-base' : 'text-ink-soft text-base'}`}>
                    {stage.label}
                  </h3>
                  {isActive && stage.id === 'preparing' && (
                    <p className="text-sm text-ink-soft mt-1">Kitchen is preparing your order…</p>
                  )}
                  {isActive && stage.id === 'ready' && (
                    <p className="text-sm text-forest mt-1">Your order is ready. The waiter is bringing it.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <h2 className="font-fraunces text-lg font-semibold text-ink mb-3">Your Items</h2>
        <div className="flex flex-col gap-3 mb-8">
          {(order?.items.length ? order.items : null)?.map((item) => (
            <div key={item.id} className="bg-paper rounded-xl shadow-sm border border-border p-3 flex justify-between items-center gap-3">
              <div className="flex gap-3 items-center min-w-0">
                <span className="font-bold text-ink">{item.quantity}x</span>
                <span className="font-medium text-ink truncate">
                  {item.name_en || `Item #${item.menu_item_id.slice(0, 8)}`}
                </span>
              </div>
              <StatusBadge status={item.status === 'served' ? 'served' : activeStage >= 3 ? 'ready' : 'preparing'} />
            </div>
          )) || (
            loading ? (
              <div className="bg-paper rounded-xl border border-border p-4 text-sm text-ink-soft text-center">
                Loading items…
              </div>
            ) : (
              <div className="bg-paper rounded-xl border border-border p-4 text-sm text-ink-soft text-center">
                No items found for this order.
              </div>
            )
          )}
        </div>

        {order && customerFeatures.loyalty && (
          <div className="bg-paper rounded-2xl shadow-sm border border-border p-4 mb-8">
            <div className="mb-3 rounded-2xl bg-forest-light px-3 py-2.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-forest/70">Loyalty earned</p>
                <p className="text-sm font-bold text-forest">+{order.loyalty_points_earned} points</p>
              </div>
              {order.review_id && (
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-forest">Reviewed</span>
              )}
            </div>
            <div className="flex justify-between text-sm text-ink-soft">
              <span>Subtotal</span>
              <PriceTag amount={Number(order.subtotal)} />
            </div>
            <div className="flex justify-between text-sm text-ink-soft mt-2">
              <span>VAT (13%)</span>
              <PriceTag amount={Number(order.vat_amount)} />
            </div>
            {Number(order.loyalty_discount_amount) > 0 && (
              <div className="flex justify-between text-sm text-forest mt-2">
                <span>Loyalty discount</span>
                <span>-<PriceTag amount={Number(order.loyalty_discount_amount)} /></span>
              </div>
            )}
            <div className="border-t border-border mt-3 pt-3 flex justify-between items-end">
              <span className="font-semibold text-ink">Total</span>
              <PriceTag amount={Number(order.grand_total)} size="lg" />
            </div>
          </div>
        )}

        {order?.status !== 'billed' && order?.status !== 'cancelled' && (
          <div className="bg-turmeric-light rounded-2xl p-5 border border-turmeric/30 flex flex-col items-center text-center mb-6">
            <Bell size={28} className="text-turmeric mb-2" />
            <h3 className="font-semibold text-ink mb-1">Need something?</h3>
            <p className="text-sm text-ink-soft mb-4">Request napkins, water, or the bill. The waiter will be notified instantly.</p>

            <button
              id="call-waiter-btn"
              onClick={handleCallWaiter}
              disabled={callCooldown > 0 || callingWaiter}
              className={`w-full h-[52px] rounded-xl font-bold text-base transition-colors border-2 flex items-center justify-center gap-2 ${
                callCooldown > 0
                  ? 'bg-forest text-white border-forest'
                  : 'bg-transparent text-ink border-ink hover:bg-ink hover:text-white'
              } disabled:opacity-80`}
            >
              {callingWaiter ? (
                <><Loader2 size={18} className="animate-spin" /> Notifying…</>
              ) : callCooldown > 0 ? (
                'Waiter notified ✓'
              ) : (
                <><Bell size={18} /> Call Waiter</>
              )}
            </button>

            {callCooldown > 0 && (
              <p className="text-xs text-ink-soft mt-3">
                You can call again in {formatTime(callCooldown)}
              </p>
            )}
          </div>
        )}

        {activeStage >= 4 && isLoggedInCustomer && order && customerFeatures.reviews && (
          <div className="mt-2 bg-paper rounded-2xl p-5 border border-border shadow-sm flex flex-col items-center text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="font-fraunces text-xl font-semibold text-ink mb-2 flex items-center gap-2">
              <MessageSquare size={20} className="text-saffron" />
              How was your order?
            </h3>
            <p className="text-sm text-ink-soft mb-4">
              {order.review_id
                ? 'Your review is already saved for this order.'
                : 'We would love to hear your feedback.'}
            </p>

            {order.review_id ? (
              <div className="w-full rounded-2xl bg-forest-light px-4 py-3 text-sm font-semibold text-forest">
                Review submitted.
              </div>
            ) : (
              <>
                <div className="flex gap-2 mb-4">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} onClick={() => setReviewRating(star)} className={`text-3xl transition-colors ${star <= reviewRating ? 'text-turmeric' : 'text-border hover:text-turmeric'}`} aria-label={`${star} stars`}>
                      ★
                    </button>
                  ))}
                </div>

                <textarea
                  value={reviewText}
                  onChange={(event) => setReviewText(event.target.value)}
                  placeholder="Share a few words about your order..."
                  className="w-full h-[88px] p-3 rounded-xl border border-border focus:border-saffron outline-none resize-none text-sm bg-paper mb-4"
                />

                <button
                  onClick={submitReview}
                  disabled={reviewing || reviewText.trim().length < 3}
                  className="w-full h-[48px] bg-ink text-white rounded-xl font-semibold text-sm active:bg-ink/80 transition-colors disabled:opacity-60"
                >
                  {reviewing ? 'Submitting...' : 'Submit Review'}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
