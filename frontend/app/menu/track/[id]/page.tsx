'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, CheckCircle2, Clock, Loader2, Bell } from 'lucide-react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { PriceTag, StatusBadge, Toast, type ToastType } from '@/components/shared';
import { getMyOrder, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';

const stages = [
  { id: 'placed', label: 'Order Placed', icon: CheckCircle2 },
  { id: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { id: 'preparing', label: 'Being Prepared', icon: Loader2 },
  { id: 'ready', label: 'Ready', icon: Clock },
  { id: 'served', label: 'Served', icon: CheckCircle2 }
];

const stageByStatus: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  preparing: 2,
  ready: 3,
  served: 4,
  billed: 4,
  cancelled: 0,
};

export default function TrackPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeStage, setActiveStage] = useState(2);
  const [callCooldown, setCallCooldown] = useState(0);
  const [toast, setToast] = useState<{msg: string, type: ToastType} | null>(null);

  useEffect(() => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#C45C1A', '#1A6B4A', '#E8A020']
    });
    setToast({ msg: 'Order is in progress.', type: 'success' });
  }, []);

  useEffect(() => {
    getMyOrder(params.id)
      .then((row) => {
        setOrder(row);
        setActiveStage(stageByStatus[row.status] ?? 0);
      })
      .catch(() => setToast({ msg: 'Could not load live order details.', type: 'error' }))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    if (callCooldown > 0) {
      const t = setTimeout(() => setCallCooldown(c => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [callCooldown]);

  const handleCallWaiter = () => {
    if (callCooldown > 0) return;
    setCallCooldown(120);
    setToast({ msg: 'Waiter notified ✓', type: 'success' });
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="flex flex-col min-h-full pb-24 bg-paper">
      <div className="h-14 px-4 flex items-center border-b border-border bg-white sticky top-0 z-30">
        <button onClick={() => router.back()} className="p-2 -ml-2 text-ink">
          <ChevronLeft size={24} />
        </button>
        <h1 className="font-fraunces text-xl font-semibold text-ink ml-2">Order #{params.id.slice(0, 8)}</h1>
      </div>

      <div className="p-6">
        <div className="mb-4 rounded-2xl border border-border bg-white p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-soft">Tracking</p>
              <h2 className="text-lg font-semibold text-ink">Order #{params.id.slice(0, 8)}</h2>
            </div>
            <StatusBadge status={order?.status || (activeStage >= 3 ? 'ready' : 'preparing')} />
          </div>
          <p className="mt-2 text-sm text-ink-soft">
            {loading ? 'Loading live order details...' : 'Table service, kitchen progress, and waiter help stay visible from one screen.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-border p-6 mb-6">
          <div className="relative pl-6">
            <div className="absolute left-3 top-2 bottom-6 w-0.5 bg-border-strong" />
            
            {stages.map((stage, idx) => {
              const isActive = idx === activeStage;
              const isPast = idx < activeStage;
              
              let color = 'text-ink-soft bg-paper-dark border-border';
              if (isPast) color = 'text-forest bg-forest-light border-forest';
              if (isActive) color = 'text-saffron bg-saffron-light border-saffron';

              return (
                <div key={stage.id} className="relative mb-8 last:mb-0">
                  <div className={`absolute -left-[35px] w-6 h-6 rounded-full border-2 flex items-center justify-center bg-white z-10 ${color}`}>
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
                    <p className="text-sm text-ink-soft mt-1">~8 minutes remaining</p>
                  )}
                  {isPast && idx === 0 && (
                    <p className="text-xs text-ink-soft mt-0.5">10:42 AM</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <h2 className="font-fraunces text-lg font-semibold text-ink mb-3">Your Items</h2>
        <div className="flex flex-col gap-3 mb-8">
          {(order?.items.length ? order.items : null)?.map((item) => (
            <div key={item.id} className="bg-white rounded-xl shadow-sm border border-border p-3 flex justify-between items-center gap-3">
              <div className="flex gap-3 items-center min-w-0">
                <span className="font-bold text-ink">{item.quantity}x</span>
                <span className="font-medium text-ink truncate">Menu item #{item.menu_item_id.slice(0, 8)}</span>
              </div>
              <StatusBadge status={item.status === 'served' ? 'served' : activeStage >= 3 ? 'ready' : 'preparing'} />
            </div>
          )) || (
            [1, 2].map((i) => (
              <div key={i} className="bg-white rounded-xl shadow-sm border border-border p-3 flex justify-between items-center">
                <div className="flex gap-3 items-center">
                  <span className="font-bold text-ink">1x</span>
                  <span className="font-medium text-ink">Order item</span>
                </div>
                <StatusBadge status={activeStage >= 3 ? 'ready' : 'preparing'} />
              </div>
            ))
          )}
        </div>

        {order && (
          <div className="bg-white rounded-2xl shadow-sm border border-border p-4 mb-8">
            <div className="flex justify-between text-sm text-ink-soft">
              <span>Subtotal</span>
              <PriceTag amount={Number(order.subtotal)} />
            </div>
            <div className="flex justify-between text-sm text-ink-soft mt-2">
              <span>VAT</span>
              <PriceTag amount={Number(order.vat_amount)} />
            </div>
            {Number(order.loyalty_discount_amount) > 0 && (
              <div className="flex justify-between text-sm text-forest mt-2">
                <span>Loyalty discount</span>
                <PriceTag amount={Number(order.loyalty_discount_amount)} />
              </div>
            )}
            <div className="border-t border-border mt-3 pt-3 flex justify-between items-end">
              <span className="font-semibold text-ink">Total</span>
              <PriceTag amount={Number(order.grand_total)} size="lg" />
            </div>
          </div>
        )}

        <div className="bg-turmeric-light rounded-2xl p-5 border border-turmeric/30 flex flex-col items-center text-center">
          <Bell size={28} className="text-turmeric mb-2" />
          <h3 className="font-semibold text-ink mb-1">Need something?</h3>
          <p className="text-sm text-ink-soft mb-4">Request napkins, water, or the bill.</p>
          
          <button 
            onClick={handleCallWaiter}
            disabled={callCooldown > 0}
            className={`w-full h-[52px] rounded-xl font-bold text-base transition-colors border-2 flex items-center justify-center ${
              callCooldown > 0 
                ? 'bg-forest text-white border-forest' 
                : 'bg-transparent text-ink border-ink hover:bg-ink hover:text-white'
            }`}
          >
            {callCooldown > 0 ? 'Waiter notified ✓' : 'Call Waiter'}
          </button>
          
          {callCooldown > 0 && (
            <p className="text-xs text-ink-soft mt-3">
              You can call again in {formatTime(callCooldown)}
            </p>
          )}
        </div>

        {activeStage >= 3 && (
          <div className="mt-8 bg-white rounded-2xl p-5 border border-border shadow-sm flex flex-col items-center text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="font-fraunces text-xl font-semibold text-ink mb-2">How was your order?</h3>
            <p className="text-sm text-ink-soft mb-4">We&apos;d love to hear your feedback.</p>
            
            <div className="flex gap-2 mb-4">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} className="text-3xl text-border hover:text-turmeric transition-colors focus:text-turmeric">
                  ★
                </button>
              ))}
            </div>
            
            <textarea 
              placeholder="Leave a comment (optional)..."
              className="w-full h-[80px] p-3 rounded-xl border border-border focus:border-saffron outline-none resize-none text-sm bg-paper mb-4"
            />
            
            <button 
              onClick={() => setToast({ msg: 'Review submitted! Thank you.', type: 'success' })}
              className="w-full h-[48px] bg-ink text-white rounded-xl font-semibold text-sm active:bg-ink/80 transition-colors"
            >
              Submit Review
            </button>
          </div>
        )}
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
