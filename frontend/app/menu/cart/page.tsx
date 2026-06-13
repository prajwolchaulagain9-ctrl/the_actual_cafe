'use client';
import Image from 'next/image';
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Phone, Loader2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCartStore } from '@/store/cartStore';
import { EmptyState, PriceTag, Toast, type ToastType } from '@/components/shared';
import { createOrder } from '@/lib/services/orderService';
import { useAuthStore } from '@/store/authStore';
import { getGuestSessionId } from '@/lib/customerSession';

export default function CartPage() {
  const router = useRouter();
  const { items, updateQty, removeItem, getTotalPrice, clearCart, setLastOrderId, cafeId, tableId, qrToken } = useCartStore();
  const { user } = useAuthStore();

  const [notes, setNotes] = useState('');
  const [phone, setPhone] = useState('');
  const [isOrdering, setIsOrdering] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const currentCafeMenuPath = useMemo(() => {
    if (!cafeId) return '/customer/dashboard#cafes';
    if (tableId) {
      const params = qrToken ? `?qr=${encodeURIComponent(qrToken)}` : '';
      return `/customer/cafes/${cafeId}/tables/${tableId}/menu${params}`;
    }
    return `/customer/cafes/${cafeId}/menu`;
  }, [cafeId, tableId, qrToken]);

  const subtotal = getTotalPrice();
  const vat = subtotal * 0.13;
  const total = subtotal + vat;

  const handlePlaceOrder = async () => {
    console.log("Place order button clicked!");
    console.log("Current state:", { cafeId, tableId, qrToken, user, itemsCount: items.length });

    if (!cafeId && !qrToken) {
      console.log("No cafe selected, showing toast and returning.");
      setToast({ msg: 'No cafe selected. Please go back and choose a cafe.', type: 'error' });
      return;
    }

    setIsOrdering(true);
    try {
      const orderPayload = {
        cafe_id: cafeId || undefined,
        table_id: tableId || undefined,
        qr_token: qrToken || undefined,
        guest_session_id: !user && qrToken ? getGuestSessionId() : undefined,
        order_type: (tableId || qrToken ? 'dine_in' : 'takeaway') as 'dine_in' | 'takeaway',
        notes: notes.trim() || undefined,
        customer_phone: phone.trim() || undefined,
        items: items.map((item) => ({
          menu_item_id: item.id,
          quantity: item.qty,
          special_instructions: item.specialInstructions || undefined,
        })),
      };

      console.log("Creating order with payload:", orderPayload);
      const order = await createOrder(orderPayload);
      console.log("Order created successfully:", order);
      
      setLastOrderId(order.id);
      clearCart();
      router.push(`/menu/track/${order.id}`);
    } catch (err: unknown) {
      console.error("Error creating order:", err);
      const data = (err as { response?: { data?: { detail?: { code?: string; message?: string }; error?: { code?: string; message?: string } } } })?.response?.data;
      const detail = data?.detail || data?.error;
      if (detail?.code === 'LOGIN_REQUIRED') {
        setToast({ msg: 'Please log in to place an order.', type: 'error' });
        setTimeout(() => router.push('/auth/login'), 1500);
      } else {
        setToast({ msg: detail?.message || 'Could not place order. Please try again.', type: 'error' });
      }
    } finally {
      setIsOrdering(false);
      console.log("Order creation process finished.");
    }
  };

  if (!mounted) return null;

  if (items.length === 0) {
    return (
      <div className="flex flex-col h-full bg-paper min-h-[80vh]">
        <div className="h-14 px-4 flex items-center border-b border-border bg-white sticky top-0 z-30">
          <button onClick={() => router.back()} className="p-2 -ml-2 text-ink">
            <ChevronLeft size={24} />
          </button>
          <h1 className="font-fraunces text-xl font-semibold text-ink ml-2">Your Order</h1>
        </div>
        <div className="flex-1 flex items-center justify-center pt-20">
          <EmptyState
            icon="☕"
            title="Your cart is empty"
            actionLabel="Browse Menu"
            onAction={() => router.push(currentCafeMenuPath)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full pb-32 bg-paper relative">
      <div className="h-14 px-4 flex items-center border-b border-border bg-white sticky top-0 z-30">
        <button onClick={() => router.back()} className="p-2 -ml-2 text-ink">
          <ChevronLeft size={24} />
        </button>
        <h1 className="font-fraunces text-xl font-semibold text-ink ml-2 flex-1">Your Order</h1>
        <span className="bg-saffron text-white text-xs font-bold px-2 py-1 rounded-pill">
          {items.reduce((acc, i) => acc + i.qty, 0)} items
        </span>
      </div>

      <div className="p-4 flex flex-col gap-4">
        {/* Not authenticated and no QR context warning */}
        {!user && !qrToken && (
          <div className="bg-turmeric-light border border-turmeric/30 rounded-xl px-4 py-3 flex items-start gap-3">
            <AlertCircle size={18} className="text-turmeric shrink-0 mt-0.5" />
            <p className="text-sm text-ink-soft">
              You&apos;re not logged in. <button onClick={() => router.push('/auth/login')} className="font-semibold text-saffron underline">Log in</button> to earn loyalty points, or continue as guest if ordering from a table QR.
            </p>
          </div>
        )}

        {/* Cart items */}
        <div className="bg-white rounded-2xl shadow-sm border border-border overflow-hidden">
          <AnimatePresence>
            {items.map((item, idx) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className={`p-3 flex gap-3 ${idx !== items.length - 1 ? 'border-b border-border' : ''}`}
              >
                <div className="relative w-14 h-14 shrink-0">
                  <Image src={item.image} alt={item.name} fill sizes="56px" className="rounded-lg object-cover" />
                </div>
                <div className="flex-1 flex flex-col min-w-0">
                  <h4 className="font-fraunces text-[15px] text-ink leading-tight">{item.name}</h4>
                  {item.specialInstructions && (
                    <p className="font-dm-sans text-xs text-ink-soft italic line-clamp-1 mt-0.5">Note: {item.specialInstructions}</p>
                  )}
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <span className="text-[13px] text-ink-soft">₨ {item.price}</span>
                    <div className="flex items-center gap-3 bg-paper-dark rounded-pill px-2 py-0.5">
                      <button onClick={() => { if (item.qty <= 1) removeItem(item.id); else updateQty(item.id, item.qty - 1); }} className="w-6 h-6 flex items-center justify-center font-bold text-ink">-</button>
                      <span className="text-sm font-bold text-ink w-3 text-center">{item.qty}</span>
                      <button onClick={() => updateQty(item.id, item.qty + 1)} className="w-6 h-6 flex items-center justify-center font-bold text-ink">+</button>
                    </div>
                    <PriceTag amount={item.price * item.qty} className="text-[15px] text-saffron" />
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Kitchen notes */}
        <div className="bg-white rounded-2xl shadow-sm border border-border p-4 flex flex-col gap-2">
          <label className="text-sm font-semibold text-ink">Anything else for the kitchen?</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, 200))}
            placeholder="e.g. no onions, extra sauce…"
            className="w-full h-[80px] p-3 rounded-xl border border-border focus:border-saffron outline-none resize-none text-sm"
          />
          <div className="text-right text-[10px] text-ink-soft">{notes.length}/200</div>
        </div>

        {/* Phone (optional, for guest loyalty hint) */}
        {!user && (
          <div className="bg-white rounded-2xl shadow-sm border border-border p-4 flex flex-col gap-2">
            <div className="flex items-center gap-2 mb-1">
              <Phone size={16} className="text-ink-soft" />
              <label className="text-sm font-semibold text-ink">Your number <span className="font-normal text-ink-soft">(optional — for points)</span></label>
            </div>
            <input
              type="tel"
              placeholder="+977 98XXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-border focus:border-saffron outline-none text-base"
            />
          </div>
        )}

        {/* Totals */}
        <div className="bg-paper-dark rounded-2xl p-4 flex flex-col gap-2 mt-2">
          <div className="flex justify-between text-sm text-ink-soft">
            <span>Subtotal</span>
            <PriceTag amount={subtotal} />
          </div>
          <div className="flex justify-between text-sm text-turmeric font-medium">
            <span>VAT 13%</span>
            <PriceTag amount={vat} />
          </div>
          <div className="h-px w-full bg-border-strong my-1" />
          <div className="flex justify-between items-end">
            <span className="font-fraunces text-lg text-ink font-semibold">Total</span>
            <PriceTag amount={total} size="lg" className="text-2xl" />
          </div>
          <p className="text-[10px] text-ink-soft text-right mt-1">VAT included as per Nepal IRD regulations</p>
        </div>
      </div>

      {/* Sticky place order button */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/90 backdrop-blur-md border-t border-border z-[60]">
        <button
          id="place-order-btn"
          onClick={handlePlaceOrder}
          disabled={isOrdering}
          className="w-full h-[56px] bg-saffron text-white rounded-xl font-fraunces text-[17px] shadow-elevated active:bg-saffron-dark transition-colors flex items-center justify-center disabled:opacity-80"
        >
          {isOrdering ? <Loader2 size={24} className="animate-spin" /> : `Place Order · ₨ ${Math.round(total)}`}
        </button>
      </div>

      <AnimatePresence>
        {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      </AnimatePresence>
    </div>
  );
}
