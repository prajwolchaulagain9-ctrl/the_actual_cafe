'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, Loader2, MessageSquare, Minus, Plus, ShieldAlert, Star } from 'lucide-react';
import { CartButton, EmptyState, LoadingSkeleton, PriceTag } from '@/components/shared';
import CustomerAccountNav from '@/components/customer/CustomerAccountNav';
import { getGuestSessionId, setQrContext } from '@/lib/customerSession';
import { getPublicMenu, type CafePublicMenu } from '@/lib/services/cafeService';
import { getMe } from '@/lib/services/authService';
import { createOrder, type OrderResponse } from '@/lib/services/orderService';
import { getMyLoyalty, previewRedemption, type LoyaltySummary, type RedeemPreview } from '@/lib/services/loyaltyService';
import { createReview, listReviews, type Review } from '@/lib/services/reviewService';
import { validateDiscount, type DiscountValidateResult } from '@/lib/services/discountService';
import { useCartStore } from '@/store/cartStore';
import type { Item } from '@/components/shared/ItemCard';

type Props = {
  tableId?: string;
};

function toItem(item: CafePublicMenu['items'][number], category: string): Item {
  return {
    id: item.id,
    name: item.name_en,
    price: Math.round(Number(item.price)),
    image: item.image_url || 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=400',
    description: item.description_en || '',
    category,
  };
}

export default function CustomerMenuExperience({ tableId }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qrToken = searchParams.get('qr');
  const { items, addItem, updateQty, removeItem, clearCart, setContext, setLastOrderId, lastOrderId, getTotalItems, getTotalPrice } = useCartStore();

  const [data, setData] = useState<CafePublicMenu | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltySummary | null>(null);
  const [preview, setPreview] = useState<RedeemPreview | null>(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [skipLogin, setSkipLogin] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [promoCode, setPromoCode] = useState('');
  const [promo, setPromo] = useState<DiscountValidateResult | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [lastOrder, setLastOrder] = useState<OrderResponse | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setContext({ tableId: tableId || null, qrToken });
    if (tableId && qrToken) setQrContext(tableId, qrToken);
    Promise.all([
      getPublicMenu(tableId),
      listReviews({ status: 'published' }),
      getMe().then((user) => {
        const isCustomer = user.role === 'customer';
        setIsLoggedIn(isCustomer);
        setCustomerName(isCustomer ? user.name : null);
        return getMyLoyalty().catch(() => null);
      }).catch(() => null),
    ])
      .then(([menu, reviewRows, loyaltySummary]) => {
        setData(menu);
        setReviews(reviewRows);
        setLoyalty(loyaltySummary);
      })
      .finally(() => setLoading(false));
  }, [tableId, qrToken, setContext]);

  const categoryById = useMemo(() => {
    const map: Record<string, string> = {};
    data?.categories.forEach((category) => {
      map[category.id] = category.name_en;
    });
    return map;
  }, [data]);

  const menuItems = useMemo(() => {
    if (!data) return [];
    return data.items.map((item) => toItem(item, categoryById[item.category_id] || 'Menu'));
  }, [data, categoryById]);

  const filteredItems = menuItems.filter((item) => activeCategory === 'All' || item.category === activeCategory);
  const subtotal = getTotalPrice();
  const vat = subtotal * 0.13;
  const total = subtotal + vat;
  const appliedDiscount = Number(preview?.discount_amount || 0);
  const promoDiscount = Number(promo?.discount_amount || 0);
  const finalTotal = Math.max(0, total - appliedDiscount - promoDiscount);

  const applyPromo = async () => {
    const code = promoCode.trim().toUpperCase();
    if (!code) return;
    setPromoError(null);
    try {
      const result = await validateDiscount(code, subtotal);
      setPromo(result);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setPromo(null);
      setPromoError(detail || 'Invalid coupon code.');
    }
  };

  useEffect(() => {
    if (!isLoggedIn || total <= 0) {
      setPreview(null);
      return;
    }
    previewRedemption(total, redeemPoints).then(setPreview).catch(() => setPreview(null));
  }, [isLoggedIn, total, redeemPoints]);

  const placeOrder = async () => {
    if (!isLoggedIn && !qrToken) {
      router.push('/auth/login');
      return;
    }
    if (!isLoggedIn && qrToken && !skipLogin) return;
    setPlacing(true);
    try {
      const order = await createOrder({
        table_id: tableId,
        qr_token: qrToken || undefined,
        guest_session_id: !isLoggedIn && qrToken ? getGuestSessionId() : undefined,
        order_type: tableId ? 'dine_in' : 'takeaway',
        notes,
        redeem_points: isLoggedIn ? redeemPoints : 0,
        discount_code: promo ? promoCode.trim().toUpperCase() : undefined,
        items: items.map((item) => ({
          menu_item_id: item.id,
          quantity: item.qty,
          special_instructions: item.specialInstructions,
        })),
      });
      setLastOrder(order);
      setLastOrderId(order.id);
      clearCart();
      setCheckoutOpen(false);
    } catch (err: unknown) {
      console.error("Error creating order in CustomerMenuExperience:", err);
      const errorObj = err as { response?: { data?: { detail?: string | { message?: string }; error?: string } }; message?: string };
      const detail = errorObj.response?.data?.detail || errorObj.response?.data?.error;
      const msg = (typeof detail === 'object' ? detail?.message : detail) || errorObj.message || 'Could not place order. Please try again.';
      alert(`Error placing order: ${msg}`);
    } finally {
      setPlacing(false);
    }
  };

  const submitReview = async () => {
    if (!reviewText.trim()) return;
    const review = await createReview({ order_id: lastOrder?.id, rating: reviewRating, comment: reviewText });
    setReviews((current) => [review, ...current]);
    setReviewText('');
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-paper p-4">
        <div className="max-w-4xl mx-auto grid gap-4">
          <LoadingSkeleton variant="text-block" />
          <LoadingSkeleton variant="card" />
          <LoadingSkeleton variant="card" />
        </div>
      </main>
    );
  }

  if (!data) {
    return <EmptyState icon="CP" title="Menu unavailable" subtitle="This cafe menu could not be loaded." />;
  }

  return (
    <main className="min-h-screen bg-paper pb-28">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-border">
        <div className="max-w-5xl mx-auto h-16 px-4 flex items-center justify-between">
          <button onClick={() => router.back()} className="min-h-11 min-w-11 flex items-center justify-center rounded-lg text-ink hover:bg-paper-dark" aria-label="Go back">
            <ChevronLeft size={22} />
          </button>
          <div className="text-center min-w-0">
            <h1 className="font-fraunces text-lg font-semibold text-ink truncate">{data.cafe?.name || 'Menu'}</h1>
            <p className="text-xs text-ink-soft truncate">{data.table ? `Table ${data.table.name}` : data.cafe?.address || 'Takeaway menu'}</p>
          </div>
          <CustomerAccountNav customerName={isLoggedIn ? customerName || 'Customer' : null} lastOrderId={lastOrder?.id || lastOrderId} />
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-4 py-5">
        <div className="relative h-44 md:h-64 rounded-lg overflow-hidden mb-4">
          <Image src={data.cafe?.image_url || 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&q=80&w=1200'} alt={data.cafe?.name || 'Cafe'} fill sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-overlay/80 to-transparent" />
          <div className="absolute left-4 bottom-4 text-white">
            <h2 className="font-fraunces text-2xl font-semibold">{data.cafe?.name || 'Menu'}</h2>
            <p className="text-sm text-white/85">{data.average_rating ? `${data.average_rating} stars from ${data.review_count} reviews` : 'No reviews yet'}</p>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-3 mb-4">
          {['All', ...data.categories.map((category) => category.name_en)].map((category) => (
            <button
              key={category}
              onClick={() => setActiveCategory(category)}
              className={`min-h-11 px-4 rounded-pill text-sm font-semibold whitespace-nowrap ${activeCategory === category ? 'bg-saffron text-white' : 'bg-white text-ink-soft border border-border'}`}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const cartItem = items.find((row) => row.id === item.id);
            const qty = cartItem?.qty || 0;
            return (
              <div key={item.id} className="bg-white border border-border rounded-lg overflow-hidden flex min-h-[132px] shadow-card">
                <div className="relative w-32 shrink-0">
                  <Image src={item.image} alt={item.name} fill sizes="128px" className="object-cover" />
                </div>
                <div className="p-3 flex-1 min-w-0 flex flex-col">
                  <p className="text-[11px] font-semibold text-forest">{item.category}</p>
                  <h3 className="font-fraunces text-lg font-semibold text-ink truncate">{item.name}</h3>
                  <p className="text-xs text-ink-soft line-clamp-2 mt-1">{item.description}</p>
                  <div className="mt-auto flex items-center justify-between">
                    <PriceTag amount={item.price} />
                    {qty === 0 ? (
                      <button onClick={() => addItem(item)} className="min-h-11 min-w-11 rounded-lg bg-saffron text-white flex items-center justify-center" aria-label={`Add ${item.name}`}>
                        <Plus size={18} />
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-saffron-light rounded-lg p-1">
                        <button onClick={() => qty <= 1 ? removeItem(item.id) : updateQty(item.id, qty - 1)} className="min-h-9 min-w-9 bg-white rounded-md flex items-center justify-center" aria-label={`Remove ${item.name}`}>
                          <Minus size={16} />
                        </button>
                        <span className="w-6 text-center font-bold text-saffron-dark">{qty}</span>
                        <button onClick={() => addItem(item)} className="min-h-9 min-w-9 bg-white rounded-md flex items-center justify-center" aria-label={`Add ${item.name}`}>
                          <Plus size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <section className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-jakarta text-lg font-bold text-ink">Reviews</h2>
            <span className="text-sm text-ink-soft">{reviews.length}</span>
          </div>
          <div className="grid gap-3">
            {reviews.slice(0, 4).map((review) => (
              <div key={review.id} className="bg-white border border-border rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-sm text-ink">{review.customer_name || 'Customer'}</p>
                  <div className="flex text-turmeric">{Array.from({ length: review.rating }).map((_, i) => <Star key={i} size={14} className="fill-turmeric" />)}</div>
                </div>
                <p className="mt-2 text-sm text-ink-soft">{review.comment}</p>
                {review.owner_reply && <p className="mt-3 border-l-2 border-forest pl-3 text-sm text-ink-soft">{review.owner_reply}</p>}
              </div>
            ))}
          </div>
        </section>

        {lastOrder && isLoggedIn && (
          <section className="mt-6 bg-white border border-border rounded-lg p-4">
            <h2 className="font-jakarta font-bold text-ink flex items-center gap-2"><MessageSquare size={18} /> Review your visit</h2>
            <div className="flex gap-2 my-3">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button key={rating} onClick={() => setReviewRating(rating)} className="min-h-11 min-w-11 rounded-lg bg-paper-dark text-turmeric" aria-label={`${rating} stars`}>
                  <Star size={18} className={rating <= reviewRating ? 'fill-turmeric mx-auto' : 'mx-auto'} />
                </button>
              ))}
            </div>
            <textarea value={reviewText} onChange={(event) => setReviewText(event.target.value)} className="w-full min-h-24 rounded-lg border border-border p-3 outline-none focus:border-saffron" placeholder="Tell others what stood out." />
            <button onClick={submitReview} className="mt-3 min-h-11 px-4 rounded-lg bg-forest text-white font-semibold">Submit review</button>
          </section>
        )}
      </section>

      <CartButton itemCount={getTotalItems()} totalPrice={getTotalPrice()} onClick={() => setCheckoutOpen(true)} />

      <AnimatePresence>
        {checkoutOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-overlay flex items-end md:items-center justify-center p-0 md:p-6">
            <motion.div initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }} className="bg-white w-full md:max-w-lg rounded-t-lg md:rounded-lg p-5 max-h-[90vh] overflow-auto">
              <h2 className="font-jakarta text-xl font-bold text-ink">Checkout</h2>
              {!isLoggedIn && qrToken && (
                <div className="mt-4 rounded-lg border border-turmeric bg-turmeric-light p-3 text-sm text-ink-soft flex gap-3">
                  <ShieldAlert size={20} className="text-turmeric shrink-0" />
                  <div>
                    <p className="font-semibold text-ink">Guest orders do not earn loyalty points.</p>
                    <label className="mt-2 flex items-center gap-2">
                      <input type="checkbox" checked={skipLogin} onChange={(event) => setSkipLogin(event.target.checked)} />
                      Continue as guest for this QR order
                    </label>
                  </div>
                </div>
              )}
              {!isLoggedIn && !qrToken && <p className="mt-3 text-sm text-crimson">Please log in before placing this order.</p>}
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-4 w-full min-h-20 rounded-lg border border-border p-3 outline-none focus:border-saffron" placeholder="Kitchen notes" />
              {isLoggedIn && loyalty && (
                <div className="mt-4 rounded-lg bg-paper-dark p-4">
                  <p className="text-sm font-semibold text-ink">Rewards balance: {loyalty.balance} points</p>
                  <input type="number" min={0} max={loyalty.balance} value={redeemPoints} onChange={(event) => setRedeemPoints(Number(event.target.value))} className="mt-2 h-11 w-full rounded-lg border border-border px-3" />
                  {preview && <p className="mt-2 text-xs text-ink-soft">{preview.message} Discount: Rs {Math.round(Number(preview.discount_amount))}</p>}
                </div>
              )}
              <div className="mt-4 rounded-lg bg-paper-dark p-4">
                <p className="text-sm font-semibold text-ink">Promo code</p>
                <div className="mt-2 flex gap-2">
                  <input
                    value={promoCode}
                    onChange={(event) => { setPromoCode(event.target.value.toUpperCase()); setPromo(null); setPromoError(null); }}
                    placeholder="e.g. WELCOME10"
                    className="h-11 flex-1 rounded-lg border border-border px-3 uppercase outline-none focus:border-saffron"
                  />
                  <button type="button" onClick={applyPromo} className="min-h-11 px-4 rounded-lg bg-forest text-white text-sm font-semibold">Apply</button>
                </div>
                {promo && <p className="mt-2 text-xs text-forest">{promo.message}</p>}
                {promoError && <p className="mt-2 text-xs text-crimson">{promoError}</p>}
              </div>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><span>Subtotal</span><PriceTag amount={subtotal} /></div>
                <div className="flex justify-between"><span>VAT 13%</span><PriceTag amount={vat} /></div>
                {promoDiscount > 0 && <div className="flex justify-between text-forest"><span>Coupon {promo?.code}</span><PriceTag amount={promoDiscount} /></div>}
                {appliedDiscount > 0 && <div className="flex justify-between text-forest"><span>Loyalty discount</span><PriceTag amount={appliedDiscount} /></div>}
                <div className="border-t border-border pt-2 flex justify-between font-bold text-lg"><span>Total</span><PriceTag amount={finalTotal} size="lg" /></div>
              </div>
              <div className="mt-5 flex gap-3">
                <button onClick={() => setCheckoutOpen(false)} className="min-h-12 flex-1 rounded-lg border border-border font-semibold">Cancel</button>
                <button onClick={placeOrder} disabled={placing || (!isLoggedIn && !!qrToken && !skipLogin)} className="min-h-12 flex-1 rounded-lg bg-saffron text-white font-semibold disabled:opacity-60">
                  {placing ? <Loader2 size={20} className="animate-spin mx-auto" /> : 'Place order'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
