'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiOrigin } from '@/lib/url';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Bell, CheckCircle2, ChevronLeft, Flame, Heart, Loader2, LogIn, MessageSquare, Minus, Plus, Star } from 'lucide-react';
import { CartButton, EmptyState, LoadingSkeleton, PriceTag } from '@/components/shared';
import { getGuestSessionId, getSelectedLocale, hasReplayedScan, markReplayedScan, setQrContext, setSelectedLocale } from '@/lib/customerSession';
import { getPublicMenu, type CafePublicMenu } from '@/lib/services/cafeService';
import api from '@/lib/api';
import { sessionMinutesLeft } from '@/lib/qrSession';
import { getMe } from '@/lib/services/authService';
import { createOrder, type OrderResponse } from '@/lib/services/orderService';
import { createReview, listReviews, type Review } from '@/lib/services/reviewService';
import { validateDiscount, type DiscountValidateResult } from '@/lib/services/discountService';
import { getMyCoupons, type CustomerCoupon } from '@/lib/services/loyaltyService';
import { useCartStore } from '@/store/cartStore';
import { useFavoriteStore } from '@/store/favoriteStore';
import type { Item } from '@/components/shared/ItemCard';
import { customerThemeDensityClass, customerThemeFontClass, customerThemeRadiusClass, customerThemeStyle, normalizeCustomerTheme } from '@/lib/customerTheme';
import { useCustomerPortal } from '@/components/customer/CustomerPortalProvider';

type Props = {
  tableId?: string;
};

function isActiveSpecial(item: CafePublicMenu['items'][number]): boolean {
  return Boolean(item.is_special_active ?? item.is_todays_special);
}

function hasSpecialDiscount(item: CafePublicMenu['items'][number]): boolean {
  return isActiveSpecial(item) && Number(item.effective_price ?? item.price) < Number(item.price);
}

function toItem(item: CafePublicMenu['items'][number], category: string): Item {
  const displayPrice = Number(item.effective_price ?? item.price);
  return {
    id: item.id,
    name: item.translated_name || item.name_en,
    price: Math.round(displayPrice / 10) * 10,
    image: item.image_url || 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=400',
    description: item.translated_description || item.description_en || '',
    category,
    isFeatured: item.is_featured,
  };
}

const LOCALE_NAMES: Record<string, string> = {
  en: 'English',
  ne: 'नेपाली',
  ja: '日本語',
  zh: '中文',
  ko: '한국어',
  hi: 'हिन्दी',
  th: 'ไทย',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  ar: 'العربية',
  ru: 'Русский',
};

export default function CustomerMenuExperience({ tableId }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshSummary, customerFeatures } = useCustomerPortal();
  const favorites = useFavoriteStore((state) => state.favorites);
  const toggleFavorite = useFavoriteStore((state) => state.toggleFavorite);
  const qrToken = searchParams.get('qr');
  const checkoutRequested = searchParams.get('checkout') === '1';
  const { items, addItem, updateQty, removeItem, clearCart, setContext, setCafeId, setLastOrderId, getTotalItems, getTotalPrice } = useCartStore();

  const [data, setData] = useState<CafePublicMenu | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [, setCustomerName] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [skipLogin, setSkipLogin] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [ownedCoupons, setOwnedCoupons] = useState<CustomerCoupon[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [selectedCouponCode, setSelectedCouponCode] = useState<string | null>(null);

  const [notes, setNotes] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promo, setPromo] = useState<DiscountValidateResult | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<OrderResponse | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sessionMins, setSessionMins] = useState<number | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [bellLoading, setBellLoading] = useState(false);
  const [bellState, setBellState] = useState<'idle' | 'called' | 'error'>('idle');
  const [locale, setLocale] = useState<string | null>(getSelectedLocale());
  const [enabledLocales, setEnabledLocales] = useState<string[]>(['en', 'ne']);
  const [langPickerOpen, setLangPickerOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setContext({ tableId: tableId || null, qrToken });
    if (tableId && qrToken) setQrContext(tableId, qrToken);
    Promise.all([
      getPublicMenu(tableId, locale || undefined),
      customerFeatures.reviews ? listReviews({ status: 'published' }).catch(() => [] as Review[]) : Promise.resolve([] as Review[]),
      getMe().then((user) => {
        const isCustomer = user.role === 'customer';
        if (!cancelled) setIsLoggedIn(isCustomer);
        if (!cancelled) setCustomerName(isCustomer ? user.name : null);
        if (isCustomer && tableId && qrToken && !hasReplayedScan(tableId, qrToken)) {
          void api.post('/scans/record', { qr_token: qrToken, table_id: tableId })
            .then(() => markReplayedScan(tableId, qrToken))
            .catch(() => null);
        }
      }).catch(() => null),
    ])
      .then(([menu, reviewRows]) => {
        if (cancelled) return;
        setData(menu);
        setCafeId(menu.cafe?.id ?? null);
        setReviews(reviewRows);
        if (menu.enabled_locales) setEnabledLocales(menu.enabled_locales);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [tableId, qrToken, locale, setContext, setCafeId, customerFeatures.reviews]);

  useEffect(() => {
    if (!checkoutRequested || loading || getTotalItems() === 0) return;
    setCheckoutOpen(true);
    setSkipLogin(false);
    setLastOrder(null);
    setOrderError(null);
    setPromo(null);
    setPromoCode('');
    setPromoError(null);
    setSelectedCouponCode(null);
    setNotes('');
  }, [checkoutRequested, getTotalItems, loading]);

  // QR session countdown — only relevant when there is a tableId (QR-scanned session)
  useEffect(() => {
    if (!tableId) return;
    const check = () => {
      const mins = sessionMinutesLeft();
      setSessionMins(mins);
      if (mins === 0) setSessionExpired(true);
    };
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [tableId]);

  useEffect(() => {
    if (!checkoutOpen || !isLoggedIn || !customerFeatures.coupons) {
      if (!checkoutOpen || !customerFeatures.coupons) {
        setOwnedCoupons([]);
        setCouponsLoading(false);
      }
      return;
    }

    let cancelled = false;
    setCouponsLoading(true);
    getMyCoupons(data?.cafe?.id)
      .then((coupons) => {
        if (!cancelled) setOwnedCoupons(coupons);
      })
      .catch(() => {
        if (!cancelled) setOwnedCoupons([]);
      })
      .finally(() => {
        if (!cancelled) setCouponsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [checkoutOpen, isLoggedIn, customerFeatures.coupons, data?.cafe?.id]);
  const categoryById = useMemo(() => {
    const map: Record<string, string> = {};
    data?.categories.forEach((category) => {
      map[category.id] = category.translated_name || category.name_en;
    });
    return map;
  }, [data]);

  const menuItems = useMemo(() => {
    if (!data) return [];
    return data.items.map((item) => toItem(item, categoryById[item.category_id] || 'Menu'));
  }, [data, categoryById]);

  const filteredItems = menuItems.filter((item) => {
    if (activeCategory === 'Favorites') return favorites.includes(item.id);
    return activeCategory === 'All' || item.category === activeCategory;
  });
  const subtotal = getTotalPrice();
  // Prices are inclusive of VAT
  const promoDiscount = Number(promo?.discount_amount || 0);
  const finalTotal = Number(Math.max(0, subtotal - promoDiscount).toFixed(2));

  const eligibleCoupons = useMemo(() => {
    const now = Date.now();
    return ownedCoupons.filter((coupon) => {
      if (!coupon.is_active) return false;
      const startsAt = new Date(coupon.valid_from).getTime();
      const endsAt = new Date(coupon.valid_to).getTime();
      if (Number.isFinite(startsAt) && startsAt > now) return false;
      if (Number.isFinite(endsAt) && endsAt < now) return false;
      if (Number(coupon.min_order || 0) > subtotal) return false;
      if (coupon.max_uses != null && coupon.uses_count >= coupon.max_uses) return false;
      return true;
    });
  }, [ownedCoupons, subtotal]);

  const applyPromo = async (explicitCode?: string) => {
    const code = (explicitCode || promoCode).trim().toUpperCase();
    if (!code) return;
    setPromoError(null);
    try {
      const result = await validateDiscount(code, subtotal, { cafeId: data?.cafe?.id, tableId: tableId || null });
      setPromoCode(code);
      setPromo(result);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { error?: { message?: string }; detail?: { message?: string } } } })?.response?.data;
      setPromo(null);
      setPromoError(detail?.detail?.message || detail?.error?.message || 'Invalid coupon code.');
    }
  };

  const placeOrder = async () => {
    if (placing) return;
    if (!isLoggedIn && !qrToken) {
      router.push('/auth/login');
      return;
    }
    if (!isLoggedIn && qrToken && !skipLogin) return;
    setPlacing(true);
    setOrderError(null);
    try {
      const order = await createOrder({
        table_id: tableId,
        qr_token: qrToken || undefined,
        guest_session_id: !isLoggedIn && qrToken ? getGuestSessionId() : undefined,
        order_type: tableId ? 'dine_in' : 'takeaway',
        notes,
        discount_code: promo ? promoCode.trim().toUpperCase() : undefined,
        items: items.map((item) => ({
          menu_item_id: item.id,
          quantity: item.qty,
          special_instructions: item.specialInstructions,
        })),
      });
      setLastOrder(order);
      setLastOrderId(order.id);
      setReviewSubmitted(false);
      clearCart();
      void refreshSummary();
      // keep modal open to show confirmation screen
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string | { message?: string }; error?: string } }; message?: string };
      const detail = errorObj.response?.data?.detail || errorObj.response?.data?.error;
      const msg = (typeof detail === 'object' ? detail?.message : detail) || errorObj.message || 'Could not place order. Please try again.';
      setOrderError(msg);
    } finally {
      setPlacing(false);
    }
  };

  const submitReview = async () => {
    if (!reviewText.trim() || reviewSubmitting || reviewSubmitted) return;
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      const review = await createReview({ order_id: lastOrder?.id, rating: reviewRating, comment: reviewText });
      setReviews((current) => [review, ...current]);
      setReviewText('');
      setReviewSubmitted(true);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setReviewError(msg || 'Could not submit review. Please try again.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const callWaiter = async () => {
    if (bellLoading || !qrToken) return;
    setBellLoading(true);
    try {
      await api.post('/tables/call-waiter', { qr_token: qrToken });
      setBellState('called');
      setTimeout(() => setBellState('idle'), 4000);
    } catch {
      setBellState('error');
      setTimeout(() => setBellState('idle'), 3000);
    } finally {
      setBellLoading(false);
    }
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
    return <EmptyState icon="SL" title="Menu unavailable" subtitle="This cafe menu could not be loaded." />;
  }

  const theme = normalizeCustomerTheme(data.cafe?.customer_theme);
  const layout = theme.layout;
  const radiusClass = customerThemeRadiusClass(theme.radius);
  const densityClass = customerThemeDensityClass(theme.density);
  const showSpecials = theme.show_specials;
  const showReviews = theme.show_reviews && customerFeatures.reviews;
  const showCoupons = theme.show_coupons && customerFeatures.coupons;
  const showCategoryTabs = theme.show_category_tabs;
  const showItemDescriptions = theme.show_item_descriptions;
  const showItemImages = theme.show_item_images;
  const showLogoBadge = theme.show_logo_badge && Boolean(data.cafe?.logo_url);
  const showStoreContact = theme.show_store_contact && Boolean(data.cafe?.address || data.cafe?.phone);
  const showOrderCta = theme.show_order_cta;
  const menuGridClass = layout === 'visual-cards'
    ? `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${densityClass}`
    : layout === 'compact-list'
      ? `grid grid-cols-1 ${densityClass} max-w-3xl mx-auto`
      : `grid grid-cols-1 md:grid-cols-2 ${densityClass}`;
  const itemCardClass = layout === 'visual-cards'
    ? `border overflow-hidden flex flex-col min-h-[320px] shadow-card ${radiusClass}`
    : layout === 'compact-list'
      ? `border overflow-hidden flex min-h-[112px] shadow-card ${radiusClass}`
      : `border overflow-hidden flex min-h-[132px] shadow-card ${radiusClass}`;
  const itemImageClass = layout === 'visual-cards' ? 'relative h-44 w-full shrink-0' : 'relative w-24 sm:w-32 shrink-0';
  const itemContentClass = layout === 'visual-cards' ? 'p-3 flex-1 min-w-0 flex flex-col' : 'p-3 flex-1 min-w-0 flex flex-col';
  const primaryButtonStyle = { backgroundColor: 'var(--customer-accent)', color: 'var(--customer-on-accent)' };
  const primaryTextStyle = { color: 'var(--customer-primary)' };
  const activePillStyle = { backgroundColor: 'var(--customer-primary)', color: 'var(--customer-on-primary)' };

  return (
    <main className={`customer-theme min-h-screen pb-40 ${customerThemeFontClass(theme.font)}`} style={{ ...customerThemeStyle(theme), backgroundColor: 'var(--customer-background)', color: 'var(--customer-text)' }}>
      <header className="sticky top-0 z-30 border-b border-border relative" style={{ backgroundColor: 'var(--customer-background)' }}>
        <div className="max-w-5xl mx-auto h-14 px-4 flex items-center gap-3">
          {tableId && (
            <button
              onClick={() => router.back()}
              className="min-h-11 min-w-11 flex items-center justify-center rounded-xl border border-border text-ink hover:bg-paper-dark shrink-0"
              aria-label="Go back"
            >
              <ChevronLeft size={20} />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="font-fraunces text-base font-bold text-ink truncate">
              {data.cafe?.name || theme.menu_label}
            </h1>
            <p className="text-xs text-ink-soft truncate">
              {data.table ? `Table ${data.table.name}` : 'Browse & order'}
            </p>
          </div>
          {enabledLocales.length > 1 && (
            <button
              onClick={() => setLangPickerOpen(!langPickerOpen)}
              className="min-h-10 min-w-10 flex items-center justify-center rounded-xl border border-border shrink-0 hover:bg-paper-dark transition-colors text-ink-soft"
              aria-label="Change language"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            </button>
          )}
          {!isLoggedIn && (
            <Link
              href={tableId ? `/auth/login?next=${encodeURIComponent(`/customer/tables/${tableId}/menu${qrToken ? `?qr=${qrToken}` : ''}`)}` : '/auth/login'}
              className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-saffron px-3 text-xs font-bold text-white transition-colors hover:bg-saffron-dark"
            >
              <LogIn size={14} />
              Sign in
            </Link>
          )}
          {getTotalItems() > 0 && (
            <button
              onClick={() => setCheckoutOpen(true)}
              className="relative min-h-10 min-w-10 flex items-center justify-center rounded-xl border border-border shrink-0 hover:bg-paper-dark transition-colors"
              style={{ color: 'var(--customer-primary)' }}
              aria-label={`Cart: ${getTotalItems()} items`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 rounded-full text-[10px] font-bold flex items-center justify-center px-1 text-white" style={{ backgroundColor: 'var(--customer-accent)' }}>
                {getTotalItems() > 99 ? '99+' : getTotalItems()}
              </span>
            </button>
          )}
        </div>
        {/* Language picker dropdown */}
        <AnimatePresence>
          {langPickerOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-40"
                onClick={() => setLangPickerOpen(false)}
              />
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15 }}
                className="absolute right-4 top-14 z-50 w-48 rounded-xl border border-border bg-paper shadow-xl overflow-hidden"
              >
                {enabledLocales.map((loc) => {
                  const active = (locale || 'en') === loc;
                  return (
                    <button
                      key={loc}
                      onClick={() => {
                        setSelectedLocale(loc);
                        setLocale(loc === 'en' ? null : loc);
                        setLangPickerOpen(false);
                      }}
                      className={`w-full px-4 py-3 text-left text-sm flex items-center justify-between transition-colors ${active ? 'bg-saffron/10 font-semibold text-saffron-dark' : 'text-ink hover:bg-paper-dark'}`}
                    >
                      <span>{LOCALE_NAMES[loc] || loc}</span>
                      {active && <CheckCircle2 size={16} className="text-saffron shrink-0" />}
                    </button>
                  );
                })}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </header>

      {/* QR session expiry warning banner — only when under 5 minutes */}
      {tableId && sessionMins !== null && sessionMins > 0 && sessionMins <= 5 && (
        <div className="bg-turmeric-light border-b border-turmeric/40 px-4 py-2 flex items-center gap-2 text-sm font-semibold text-saffron-dark">
          <AlertTriangle size={15} className="shrink-0" />
          Table session expires in {sessionMins} min{sessionMins !== 1 ? 's' : ''} — complete your order soon.
        </div>
      )}

      {/* QR session expired modal */}
      {sessionExpired && (
        <div className="fixed inset-0 z-[100] bg-overlay flex items-center justify-center p-6">
          <div className="bg-paper rounded-2xl border border-border p-6 max-w-sm w-full text-center shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-turmeric-light flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={26} className="text-turmeric" />
            </div>
            <h2 className="font-fraunces text-xl font-bold text-ink">Session expired</h2>
            <p className="text-ink-soft text-sm mt-2">
              Your table session has ended. Please scan the QR code again to continue ordering.
            </p>
            <button
              onClick={() => router.push('/qr-gate')}
              className="mt-5 w-full h-12 rounded-xl bg-saffron text-white font-semibold"
            >
              Scan QR Code
            </button>
          </div>
        </div>
      )}

      <section className="max-w-5xl mx-auto px-4 py-5">
        {/* Hero card — only shown on standalone menu (no table QR scan) */}
        {!tableId && (
        <div className="mb-4 rounded-3xl border border-border overflow-hidden shadow-card" style={{ backgroundColor: 'var(--customer-surface)' }}>
          <div className="grid gap-4 p-4 md:grid-cols-[1.3fr_.9fr] md:p-5">
            <div className="flex flex-col justify-between gap-4">
              <div>
                {theme.menu_label && (
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: 'var(--customer-primary)' }}>
                    {theme.menu_label}
                  </p>
                )}
                {theme.hero_title && (
                  <h2 className="mt-2 font-fraunces text-2xl md:text-3xl font-bold leading-tight" style={{ color: 'var(--customer-text)' }}>
                    {theme.hero_title}
                  </h2>
                )}
                {theme.hero_subtitle && (
                  <p className="mt-2 max-w-xl text-sm leading-relaxed" style={{ color: 'var(--customer-muted)' }}>
                    {theme.hero_subtitle}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {showSpecials && theme.specials_title && <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-primary)' }}>{theme.specials_title}</span>}
                {showReviews && theme.reviews_title && <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--customer-accent-soft)', color: 'var(--customer-text)' }}>{theme.reviews_title}</span>}
                {showOrderCta && theme.checkout_label && <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--customer-surface)', color: 'var(--customer-text)', border: '1px solid var(--customer-border)' }}>{theme.checkout_label}</span>}
              </div>
              {showStoreContact && (data.cafe?.address || data.cafe?.phone) && (
                <div className="flex flex-wrap gap-2 text-xs font-medium" style={{ color: 'var(--customer-muted)' }}>
                  {data.cafe?.address && <span className="rounded-full border px-3 py-1" style={{ borderColor: 'var(--customer-border)' }}>{data.cafe.address}</span>}
                  {data.cafe?.phone && <span className="rounded-full border px-3 py-1" style={{ borderColor: 'var(--customer-border)' }}>{data.cafe.phone}</span>}
                </div>
              )}
            </div>
            <div className="relative min-h-36 sm:min-h-52 overflow-hidden rounded-2xl border border-border">
              <Image src={data.cafe?.image_url || 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&q=80&w=1200'} alt={data.cafe?.name || 'Cafe'} fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
              {showLogoBadge && data.cafe?.logo_url && (
                <div className={`absolute top-4 left-4 h-12 w-12 overflow-hidden border-2 border-white bg-white shadow-card ${radiusClass}`}>
                  <Image src={data.cafe.logo_url} alt={`${data.cafe?.name || 'Cafe'} logo`} fill sizes="48px" className="object-contain p-1" />
                </div>
              )}
              <div className="absolute left-4 bottom-4 text-white">
                <h3 className="font-fraunces text-xl font-semibold">{data.cafe?.name || theme.menu_label}</h3>
                {showReviews && <p className="text-sm text-white/85">{data.average_rating ? `${data.average_rating} stars from ${data.review_count} reviews` : 'No reviews yet'}</p>}
              </div>
            </div>
          </div>
        </div>
        )} {/* end !tableId hero */}

        {/* Today's Special strip */}
        {showSpecials && data.items.some(isActiveSpecial) && (
          <div className="mb-5">
            <div className="flex items-center gap-2 mb-2">
              <Flame size={16} className="text-orange-500 shrink-0" />
              <h2 className="font-fraunces text-base font-bold text-ink">{theme.specials_title}</h2>
            </div>
            <div className="relative">
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-none">
              {data.items.filter(isActiveSpecial).map((item) => {
                const cartItem = items.find((row) => row.id === item.id);
                const qty = cartItem?.qty || 0;
                const mapped = toItem(item, categoryById[item.category_id] || 'Menu');
                return (
                  <div key={item.id} className="shrink-0 w-48 bg-paper border border-orange-200 rounded-xl overflow-hidden shadow-sm">
                    <div className="relative h-28">
                      <Image src={mapped.image} alt={mapped.name} fill sizes="192px" className="object-cover" />
                      <div className="absolute top-2 left-2 flex items-center gap-1 bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                        <Flame size={10} /> {item.special_event_name || 'Special'}
                      </div>
                    </div>
                    <div className="p-2.5">
                      <p className="font-fraunces text-sm font-semibold text-ink truncate">{mapped.name}</p>
                      {item.special_note && <p className="text-[11px] text-ink-soft line-clamp-1 mt-0.5">{item.special_note}</p>}
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex flex-col leading-tight">
                          <span className="text-xs font-bold" style={primaryTextStyle}>Rs. {mapped.price}</span>
                          {hasSpecialDiscount(item) && <span className="text-[10px] text-ink-soft line-through">Rs. {Math.round(Number(item.price) / 10) * 10}</span>}
                        </div>
                        {qty === 0 ? (
                          <button onClick={() => addItem(mapped)} className="h-9 w-9 rounded-lg bg-saffron text-white flex items-center justify-center transition-transform active:scale-95" style={primaryButtonStyle} aria-label={`Add ${mapped.name}`}>
                            <Plus size={14} />
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 bg-saffron-light rounded-lg p-0.5">
                            <button onClick={() => qty <= 1 ? removeItem(mapped.id) : updateQty(mapped.id, qty - 1)} className="h-9 w-9 bg-paper rounded-md flex items-center justify-center transition-transform active:scale-95" aria-label={`Remove ${mapped.name}`}>
                              <Minus size={12} />
                            </button>
                            <span className="w-5 text-center text-xs font-bold text-saffron-dark">{qty}</span>
                            <button onClick={() => addItem(mapped)} className="h-9 w-9 bg-paper rounded-md flex items-center justify-center transition-transform active:scale-95" aria-label={`Add ${mapped.name}`}>
                              <Plus size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
              <div className="pointer-events-none absolute right-0 top-0 bottom-2 w-8 bg-gradient-to-l from-[var(--customer-background)] to-transparent" />
            </div>
          </div>
        )}

        {showCategoryTabs && (
          <div className="relative mb-4">
            <div className="flex gap-2 overflow-x-auto pb-3 scrollbar-none snap-x snap-mandatory -mx-4 px-4">
              {['All', 'Favorites', ...data.categories.map((category) => category.translated_name || category.name_en)].map((category) => (
                <button
                  key={category}
                  onClick={() => setActiveCategory(category)}
                  className={`min-h-11 px-4 rounded-pill text-sm font-semibold whitespace-nowrap snap-start ${activeCategory === category ? '' : 'bg-paper text-ink-soft border border-border'}`}
                  style={activeCategory === category ? activePillStyle : undefined}
                >
                  {category}
                </button>
              ))}
            </div>
            <div className="pointer-events-none absolute right-0 top-0 bottom-3 w-8 bg-gradient-to-l from-[var(--customer-background)] to-transparent" />
          </div>
        )}

        <div className={menuGridClass}>
          {filteredItems.map((item) => {
            const cartItem = items.find((row) => row.id === item.id);
            const qty = cartItem?.qty || 0;
            const rawItem = data.items.find((d) => d.id === item.id);
            return (
              <div key={item.id} className={`${itemCardClass} ${rawItem && isActiveSpecial(rawItem) ? 'border-orange-200' : 'border-border'}`} style={{ backgroundColor: 'var(--customer-surface)' }}>
                <div className={itemImageClass}>
                  {showItemImages ? (
                    <Image src={item.image} alt={item.name} fill sizes="128px" className="object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-white/90 to-white">
                      <span className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--customer-primary)' }}>
                        {theme.menu_label}
                      </span>
                    </div>
                  )}
                  {rawItem && isActiveSpecial(rawItem) && (
                    <div className="absolute top-1.5 left-1.5 flex items-center gap-0.5 bg-orange-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                      <Flame size={8} /> {rawItem.special_event_name || 'Special'}
                    </div>
                  )}
                  <button onClick={() => toggleFavorite(item.id)} className="absolute top-1.5 right-1.5 h-9 w-9 rounded-full bg-white/85 text-saffron flex items-center justify-center" aria-label="Toggle favorite">
                    <Heart size={14} className={favorites.includes(item.id) ? 'fill-current' : ''} />
                  </button>
                </div>
                <div className={itemContentClass}>
                  <h3 className="font-fraunces text-lg font-semibold truncate" style={{ color: 'var(--customer-text)' }}>{item.name}</h3>
                  <p className="text-xs line-clamp-2 mt-1" style={{ color: 'var(--customer-muted)' }}>{showItemDescriptions ? item.description : 'Tap any item to see details at checkout.'}</p>
                  <div className="mt-auto flex items-center justify-between">
                    <div className="flex flex-col leading-tight">
                      <PriceTag amount={item.price} />
                      {rawItem && hasSpecialDiscount(rawItem) && (
                        <span className="text-[11px] text-ink-soft line-through">Rs. {Math.round(Number(rawItem.price) / 10) * 10}</span>
                      )}
                    </div>
                    {qty === 0 ? (
                      <button onClick={() => { addItem(item); if (navigator.vibrate) navigator.vibrate(50); }} className="min-h-11 min-w-11 rounded-lg bg-saffron text-white flex items-center justify-center transition-transform active:scale-95" style={primaryButtonStyle} aria-label={`Add ${item.name}`}>
                        <Plus size={18} />
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-saffron-light rounded-lg p-1">
                        <button onClick={() => qty <= 1 ? removeItem(item.id) : updateQty(item.id, qty - 1)} className="min-h-9 min-w-9 bg-paper rounded-md flex items-center justify-center transition-transform active:scale-95" aria-label={`Remove ${item.name}`}>
                          <Minus size={16} />
                        </button>
                        <span className="w-6 text-center font-bold text-saffron-dark">{qty}</span>
                        <button onClick={() => { addItem(item); if (navigator.vibrate) navigator.vibrate(30); }} className="min-h-9 min-w-9 bg-paper rounded-md flex items-center justify-center transition-transform active:scale-95" aria-label={`Add ${item.name}`}>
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

        {showReviews && (
          <section className="mt-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-fraunces text-lg font-bold text-ink">{theme.reviews_title}</h2>
              <span className="text-sm text-ink-soft">{reviews.length}</span>
            </div>
            <div className="grid gap-3">
              {reviews.length === 0 && (
                <div className="bg-paper border border-dashed border-border rounded-lg p-4 text-sm text-ink-soft">
                  No reviews yet. Completed guests can leave the first review after ordering.
                </div>
              )}
              {reviews.slice(0, 4).map((review) => (
                <div key={review.id} className="bg-paper border border-border rounded-lg p-4">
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
        )}

        {lastOrder && isLoggedIn && showReviews && (
          <section className="mt-6 bg-paper border border-border rounded-lg p-4">
            <h2 className="font-jakarta font-bold text-ink flex items-center gap-2"><MessageSquare size={18} /> Review your visit</h2>
            {reviewSubmitted ? (
              <p className="mt-3 text-sm text-forest font-semibold">Thanks for your review!</p>
            ) : (
              <>
                <div className="flex gap-2 my-3">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button key={rating} onClick={() => setReviewRating(rating)} className="min-h-11 min-w-11 rounded-lg bg-paper-dark text-turmeric" aria-label={`${rating} stars`}>
                      <Star size={18} className={rating <= reviewRating ? 'fill-turmeric mx-auto' : 'mx-auto'} />
                    </button>
                  ))}
                </div>
                <textarea value={reviewText} onChange={(event) => setReviewText(event.target.value)} maxLength={500} className="w-full min-h-24 rounded-lg border border-border p-3 outline-none focus:border-saffron" placeholder="Tell others what stood out." />
                {reviewError && <p className="mt-2 text-xs text-crimson">{reviewError}</p>}
                <button onClick={submitReview} disabled={reviewSubmitting} className="mt-3 min-h-11 px-4 rounded-lg bg-forest text-white font-semibold disabled:opacity-60">
                  {reviewSubmitting ? 'Submitting…' : 'Submit review'}
                </button>
              </>
            )}
          </section>
        )}
      </section>

      <CartButton
        itemCount={getTotalItems()}
        totalPrice={getTotalPrice()}
        label={theme.checkout_label}
        style={primaryButtonStyle}
        onClick={() => {
          setCheckoutOpen(true);
          setSkipLogin(false);
          setLastOrder(null);
          setOrderError(null);
          setPromo(null);
          setPromoCode('');
          setPromoError(null);
          setSelectedCouponCode(null);
          setNotes('');
        }}
      />

      <AnimatePresence>
        {checkoutOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] bg-overlay flex items-end md:items-center justify-center p-0 md:p-6">
            <motion.div initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }} className="bg-paper w-full md:max-w-lg rounded-t-2xl md:rounded-2xl p-5 max-h-[92vh] overflow-auto" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.25rem)' }}>
              {lastOrder ? (
                /* ── Order confirmed ── */
                <div className="py-4 flex flex-col items-center text-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-forest-light flex items-center justify-center">
                    <CheckCircle2 size={32} className="text-forest" />
                  </div>
                  <div>
                    <h2 className="font-fraunces text-2xl font-bold text-ink">Order Placed!</h2>
                    <p className="text-ink-soft text-sm mt-1">Your order is on its way to the kitchen.</p>
                  </div>
                  <div className="w-full bg-paper-dark rounded-xl p-4 text-left space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-ink-soft">Order</span>
                      <span className="font-mono font-bold text-ink">#{lastOrder.id.slice(0, 8).toUpperCase()}</span>
                    </div>
                    {lastOrder.table_name && (
                      <div className="flex justify-between text-sm">
                        <span className="text-ink-soft">Table</span>
                        <span className="font-semibold text-ink">{lastOrder.table_name}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-bold pt-1 border-t border-border mt-1">
                      <span>Total</span>
                      <PriceTag amount={Number(lastOrder.grand_total)} />
                    </div>
                  </div>
                  <button
                    onClick={() => { setCheckoutOpen(false); setLastOrder(null); }}
                    className="w-full h-12 rounded-xl bg-saffron text-white font-bold flex items-center justify-center gap-2 text-sm" style={primaryButtonStyle}
                  >
                    Back to Menu
                  </button>
                </div>
              ) : !isLoggedIn && !skipLogin ? (
                /* ── Phase 1: Auth gate ── */
                <div className="py-4 flex flex-col gap-4">
                  <div>
                    <h2 className="font-fraunces text-xl font-bold text-ink">Ready to order</h2>
                    <p className="text-ink-soft text-sm mt-1">
                      Sign in to earn loyalty points, or continue as a guest.
                    </p>
                  </div>
                  {qrToken && (
                    <button
                      onClick={() => setSkipLogin(true)}
                      className="w-full h-12 rounded-xl bg-saffron text-white font-bold text-sm hover:opacity-90 transition-colors" style={primaryButtonStyle}
                    >
                      Continue as Guest
                    </button>
                  )}
                  <a
                    href={`${apiOrigin()}/api/v1/auth/google/start?intent=customer&next=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/')}`}
                    className="w-full h-12 rounded-xl border border-border text-ink font-semibold text-sm hover:bg-paper-dark transition-colors flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                    Sign in with Google
                  </a>
                  <button
                    onClick={() => router.push('/auth/login')}
                    className="text-sm text-ink-soft hover:text-ink transition-colors text-center py-1"
                  >
                    Sign in with email
                  </button>
                  <button
                    onClick={() => setCheckoutOpen(false)}
                    className="text-sm text-ink-soft hover:text-ink transition-colors text-center py-1"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                /* ── Phase 2: Order form ── */
                <>
                  <h2 className="font-jakarta text-xl font-bold text-ink">Checkout</h2>
                  <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} className="mt-4 w-full min-h-20 rounded-lg border border-border p-3 outline-none focus:border-saffron" placeholder="Kitchen notes" />
                  <div className="mt-4 rounded-lg bg-paper-dark p-4">
                    <p className="text-sm font-semibold text-ink">Promo code</p>
                    {showCoupons && isLoggedIn && (
                      <div className="mt-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Saved rewards</p>
                          {couponsLoading && <span className="text-[11px] text-ink-soft">Loading…</span>}
                        </div>
                        {eligibleCoupons.length > 0 ? (
                          <div className="mt-2 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                            {eligibleCoupons.map((coupon) => (
                              <button
                                key={coupon.id}
                                type="button"
                                onClick={() => {
                                  const code = coupon.code.toUpperCase();
                                  setSelectedCouponCode(code);
                                  setPromoCode(code);
                                  setPromo(null);
                                  setPromoError(null);
                                  void applyPromo(code);
                                }}
                                className={`shrink-0 rounded-xl border px-3 py-2 text-left transition-colors ${selectedCouponCode === coupon.code.toUpperCase() ? 'border-saffron bg-saffron-light' : 'border-border bg-white hover:bg-paper'}`}
                              >
                                <p className="font-mono text-xs font-bold text-ink">{coupon.code}</p>
                                <p className="text-[11px] text-ink-soft">Rs {Number(coupon.value).toLocaleString()} off</p>
                              </button>
                            ))}
                          </div>
                        ) : !couponsLoading ? (
                          <p className="mt-2 text-xs text-ink-soft">No eligible saved coupons for this cart yet.</p>
                        ) : null}
                      </div>
                    )}
                    <div className="mt-2 flex gap-2">
                      <input
                        value={promoCode}
                        onChange={(event) => { setPromoCode(event.target.value.toUpperCase()); setPromo(null); setPromoError(null); setSelectedCouponCode(null); }}
                        placeholder="e.g. WELCOME10"
                        maxLength={50}
                        className="h-11 flex-1 rounded-lg border border-border px-3 uppercase outline-none focus:border-saffron"
                      />
                      <button type="button" onClick={() => void applyPromo()} className="min-h-11 px-4 rounded-lg bg-forest text-white text-sm font-semibold" style={primaryButtonStyle}>Apply</button>
                    </div>
                    {promo && <p className="mt-2 text-xs text-forest">{promo.message}</p>}
                    {promoError && <p className="mt-2 text-xs text-crimson">{promoError}</p>}
                  </div>
                  <div className="mt-4 space-y-1.5 text-sm bg-paper-dark rounded-xl p-3">
                    <div className="flex justify-between text-ink-soft">
                      <span>Subtotal</span>
                      <PriceTag amount={subtotal} />
                    </div>
                    {promoDiscount > 0 && (
                      <div className="flex justify-between text-forest">
                        <span>Coupon {promo?.code}</span>
                        <span>- <PriceTag amount={promoDiscount} /></span>
                      </div>
                    )}
                    <div className="border-t border-border pt-2 mt-1 flex justify-between font-bold text-base">
                      <span>Total <span className="text-xs font-normal text-ink-soft">(VAT incl.)</span></span>
                      <PriceTag amount={finalTotal} size="lg" />
                    </div>
                  </div>
                  {orderError && <p className="mt-3 text-sm text-crimson">{orderError}</p>}
                  <div className="mt-3 flex gap-3">
                    <button onClick={() => setCheckoutOpen(false)} className="min-h-12 flex-1 rounded-lg border border-border font-semibold">Cancel</button>
                    <button onClick={placeOrder} disabled={placing} className="min-h-12 flex-1 rounded-lg bg-saffron text-white font-semibold disabled:opacity-60 transition-transform active:scale-[0.98]" style={primaryButtonStyle}>
                      {placing ? <Loader2 size={20} className="animate-spin mx-auto" /> : 'Place order'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating bell button — only shown when there's a QR/table session */}
      {tableId && qrToken && (
        <div
          className="fixed right-4 z-40 flex flex-col items-end gap-2 max-w-5xl transition-all duration-300"
          style={{
            right: 'max(1rem, calc((100vw - 64rem) / 2 + 1rem))',
            bottom: getTotalItems() > 0
              ? 'calc(152px + env(safe-area-inset-bottom))'
              : 'calc(80px + env(safe-area-inset-bottom))'
          }}
        >
          {bellState === 'called' && (
            <div className="bg-forest text-white text-xs font-semibold rounded-xl px-3 py-1.5 shadow-lg animate-in fade-in slide-in-from-bottom-2">
              ✓ Waiter called!
            </div>
          )}
          {bellState === 'error' && (
            <div className="bg-crimson text-white text-xs font-semibold rounded-xl px-3 py-1.5 shadow-lg animate-in fade-in slide-in-from-bottom-2">
              Try again in a moment
            </div>
          )}
          <button
            onClick={callWaiter}
            disabled={bellLoading || bellState === 'called'}
            aria-label="Call waiter"
            className={`w-14 h-14 rounded-2xl shadow-xl flex items-center justify-center transition-all duration-200 active:scale-95 disabled:opacity-70 ${
              bellState === 'called'
                ? 'bg-forest text-white'
                : 'bg-paper border-2 border-border text-ink hover:border-saffron hover:text-saffron'
            }`}
          >
            {bellLoading
              ? <Loader2 size={22} className="animate-spin" />
              : bellState === 'called'
                ? <CheckCircle2 size={22} />
                : <Bell size={22} />
            }
          </button>
        </div>
      )}
    </main>
  );
}



















