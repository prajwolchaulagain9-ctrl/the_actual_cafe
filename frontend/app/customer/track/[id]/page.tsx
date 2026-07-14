'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, CheckCircle2, Loader2, Bell, MessageSquare } from 'lucide-react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { io } from 'socket.io-client';
import { EmptyState, PriceTag, Toast, type ToastType } from '@/components/shared';
import { getExistingGuestSessionId, getQrContext } from '@/lib/customerSession';
import { createReview } from '@/lib/services/reviewService';
import { getMe } from '@/lib/services/authService';
import { getMyOrder, getGuestOrder, callWaiter, type OrderResponse } from '@/lib/services/orderService';
import { useCartStore } from '@/store/cartStore';
import { useCustomerPortal } from '@/components/customer/CustomerPortalProvider';

// Simplified 3-stage flow: placed → ready → done
const stages = [
  { id: 'pending',   label: 'Order Placed',   detail: 'Your order is being prepared by the kitchen.' },
  { id: 'ready',     label: 'Food is Ready',   detail: 'Your order is ready — waiter is on the way.' },
  { id: 'completed', label: 'Enjoy your meal', detail: 'Thank you for dining with us!' },
];

function stageIndex(status: string): number {
  if (status === 'pending' || status === 'confirmed') return 0;
  if (status === 'preparing') return 0;
  if (['ready', 'served', 'billed'].includes(status)) return 1;
  if (status === 'completed') return 2;
  return 0;
}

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
        const stage = stageIndex(row.status);
        setActiveStage(stage);
        hasLoadedOrderRef.current = true;
        if (stage >= 2 && !didConfettiRef.current) {
          didConfettiRef.current = true;
          const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (!prefersReduced) {
            confetti({ particleCount: 50, spread: 50, origin: { y: 0.6 }, colors: ['#92400E', '#B45309', '#15803D'], disableForReducedMotion: true });
          }
          if (navigator.vibrate) navigator.vibrate(200);
        }
      })
      .catch((err: unknown) => {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (!hasLoadedOrderRef.current) {
          setError(status === 404 ? 'This order could not be found.' : 'We could not load this order.');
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

  useEffect(() => { loadOrder(); }, [loadOrder]);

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
      if (!event.order_id || event.order_id === params.id) loadOrder();
    });
    return () => { socket.disconnect(); };
  }, [authChecked, isLoggedInCustomer, loadOrder, params.id]);

  useEffect(() => {
    const interval = setInterval(loadOrder, 30_000);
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
      setToast({ msg: 'Waiter notified — someone will be with you shortly.', type: 'success' });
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

  const submitReview = async () => {
    if (!order || !reviewText.trim() || !isLoggedInCustomer || reviewing || order.review_id) return;
    setReviewing(true);
    try {
      const review = await createReview({ order_id: order.id, rating: reviewRating, comment: reviewText.trim() });
      setOrder((cur) => cur ? { ...cur, review_id: review.id } : cur);
      setToast({ msg: 'Review submitted — thank you!', type: 'success' });
    } catch (err: unknown) {
      const { message, code } = extractReviewError(err);
      if (code === 'REVIEW_EXISTS') {
        setOrder((cur) => cur ? { ...cur, review_id: cur.review_id || 'existing' } : cur);
        setToast({ msg: 'Review already submitted for this order.', type: 'info' });
      } else {
        setToast({ msg: message, type: 'error' });
      }
    } finally {
      setReviewing(false);
    }
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  if (!loading && error && !order) {
    return (
      <div className="min-h-full bg-paper p-6">
        <EmptyState icon="SL" title="Order unavailable" subtitle={error} actionLabel="Go back" onAction={() => router.back()} />
      </div>
    );
  }

  const isCancelled = order?.status === 'cancelled';
  const isDone = activeStage >= 2;

  return (
    <div className="flex flex-col min-h-full pb-24" style={themeStyle}>
      {/* Header */}
      <div className="h-14 px-4 flex items-center border-b sticky top-0 z-30 backdrop-blur-md" style={{ backgroundColor: 'var(--customer-surface)', borderBottomColor: 'var(--customer-border)' }}>
        <button onClick={() => router.back()} className="p-2 -ml-2" style={{ color: 'var(--customer-muted)' }}>
          <ChevronLeft size={24} />
        </button>
        <h1 className="font-fraunces text-xl font-semibold ml-2" style={{ color: 'var(--customer-text)' }}>
          Your Order
        </h1>
        {order?.table_name && (
          <span className="ml-auto text-xs px-2.5 py-1 rounded-full bg-paper-dark text-ink-soft font-medium">{order.table_name}</span>
        )}
      </div>

      <div className="max-w-lg mx-auto w-full p-4 flex flex-col gap-4">
        {/* Stage tracker */}
        {!isCancelled && (
          <div className="bg-paper rounded-2xl border border-border p-5">
            <div className="relative pl-7">
              <div className="absolute left-3 top-3 bottom-3 w-0.5 bg-border" />
              {stages.map((stage, idx) => {
                const isPast = idx < activeStage;
                const isActive = idx === activeStage;
                return (
                  <div key={stage.id} className="relative mb-6 last:mb-0">
                    <div className={`absolute -left-[28px] w-5 h-5 rounded-full border-2 flex items-center justify-center bg-paper z-10 ${
                      isPast ? 'border-forest bg-forest-light' : isActive ? 'border-saffron bg-saffron-light' : 'border-border'
                    }`}>
                      {isPast ? <CheckCircle2 size={11} className="text-forest" /> : isActive ? <div className="w-1.5 h-1.5 rounded-full bg-saffron" /> : <div className="w-1.5 h-1.5 rounded-full bg-border-strong" />}
                    </div>
                    {isActive && (
                      <motion.div layoutId="pulse" className="absolute -left-[28px] w-5 h-5 rounded-full bg-saffron opacity-20 animate-ping z-0" />
                    )}
                    <p className={`font-semibold ${isActive ? 'text-saffron' : isPast ? 'text-forest' : 'text-ink-soft'}`}>
                      {stage.label}
                    </p>
                    {isActive && (
                      <p className="text-xs text-ink-soft mt-0.5">{stage.detail}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {isCancelled && (
          <div className="bg-crimson-light border border-crimson/20 rounded-2xl p-4 text-center">
            <p className="font-semibold text-crimson">Order Cancelled</p>
            <p className="text-xs text-ink-soft mt-1">Please speak with staff if you have questions.</p>
          </div>
        )}

        {/* Items — compact list, no status per item */}
        {order && (
          <div className="bg-paper rounded-2xl border border-border divide-y divide-border overflow-hidden">
            {loading && !order ? (
              <div className="p-4 text-sm text-ink-soft text-center flex items-center justify-center gap-2">
                <Loader2 size={14} className="animate-spin" /> Loading…
              </div>
            ) : order.items.map((item) => (
              <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-bold text-ink-soft bg-paper-dark rounded-md px-1.5 py-0.5 shrink-0">{item.quantity}×</span>
                  <span className="text-sm font-medium text-ink truncate">{item.name_en || `Item #${item.menu_item_id.slice(0, 6)}`}</span>
                </div>
                <PriceTag amount={Number(item.subtotal)} className="text-sm text-ink-soft shrink-0" />
              </div>
            ))}
            <div className="px-4 py-3 flex justify-between items-center bg-paper-dark">
              <span className="font-bold text-ink text-sm">Total <span className="font-normal text-xs text-ink-soft">(VAT incl.)</span></span>
              <PriceTag amount={Number(order?.grand_total ?? 0)} size="lg" />
            </div>
          </div>
        )}

        {/* Loyalty points */}
        {order && customerFeatures.loyalty && Number(order.loyalty_points_earned) > 0 && (
          <div className="bg-forest-light border border-forest/20 rounded-2xl px-4 py-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-forest">Loyalty points earned</p>
            <span className="text-sm font-bold text-forest">+{order.loyalty_points_earned}</span>
          </div>
        )}

        {/* Call waiter */}
        {order && !isDone && !isCancelled && (
          <div className="bg-paper rounded-2xl border border-border p-4 flex flex-col items-center text-center gap-3">
            <Bell size={22} className="text-saffron" />
            <p className="text-sm text-ink-soft">Need something? Tap to alert your waiter.</p>
            <button
              onClick={handleCallWaiter}
              disabled={callCooldown > 0 || callingWaiter}
              className={`w-full h-12 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 ${
                callCooldown > 0 ? 'bg-forest text-white' : 'border-2 border-ink text-ink hover:bg-ink hover:text-white'
              } disabled:opacity-80`}
            >
              {callingWaiter
                ? <><Loader2 size={16} className="animate-spin" /> Notifying…</>
                : callCooldown > 0
                  ? <>Waiter notified ✓ <span className="opacity-70 text-xs font-normal">({formatTime(callCooldown)})</span></>
                  : <><Bell size={16} /> Call Waiter</>
              }
            </button>
          </div>
        )}

        {/* Review — only after completed */}
        {isDone && isLoggedInCustomer && order && customerFeatures.reviews && (
          <div className="bg-paper rounded-2xl border border-border p-5">
            <h3 className="font-fraunces text-lg font-semibold text-ink mb-1 flex items-center gap-2">
              <MessageSquare size={18} className="text-saffron" /> How was your visit?
            </h3>
            {order.review_id ? (
              <p className="text-sm text-forest font-medium mt-2">Thanks for your review!</p>
            ) : (
              <>
                <div className="flex gap-2 my-3">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} onClick={() => setReviewRating(star)} className={`text-3xl transition-colors ${star <= reviewRating ? 'text-turmeric' : 'text-border hover:text-turmeric'}`} aria-label={`${star} stars`}>★</button>
                  ))}
                </div>
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share a few words about your experience…"
                  maxLength={500}
                  className="w-full min-h-20 p-3 rounded-xl border border-border focus:border-saffron outline-none resize-none text-base bg-paper mb-3"
                />
                <button
                  onClick={submitReview}
                  disabled={reviewing || reviewText.trim().length < 3}
                  className="w-full h-11 bg-ink text-white rounded-xl font-semibold text-sm disabled:opacity-60 transition-colors"
                >
                  {reviewing ? 'Submitting…' : 'Submit Review'}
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
