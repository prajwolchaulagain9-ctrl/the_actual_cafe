'use client';
import { useEffect, useState, useCallback } from 'react';
import { getOrder, type OrderResponse } from '@/lib/services/orderService';
import { CheckCircle2, ChefHat, Clock, Loader2, Package, Timer, Utensils } from 'lucide-react';

// ── Status step definitions ───────────────────────────────────────────────
const STEPS = [
  { key: 'pending',   label: 'Order Placed',   icon: Package,      desc: 'Your order is received and awaiting confirmation.' },
  { key: 'confirmed', label: 'Confirmed',       icon: CheckCircle2, desc: 'Order confirmed and sent to kitchen.' },
  { key: 'preparing', label: 'Being Prepared',  icon: ChefHat,      desc: 'Your food is being cooked.' },
  { key: 'ready',     label: 'Ready',           icon: Utensils,     desc: 'Your order is ready! Waiter is on the way.' },
  { key: 'served',    label: 'Served',          icon: CheckCircle2, desc: 'Enjoy your meal!' },
];

const TERMINAL = new Set(['completed', 'cancelled', 'billed']);

function stepIndex(status: string) {
  const idx = STEPS.findIndex(s => s.key === status);
  return idx >= 0 ? idx : 0;
}

function timeAgo(iso: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m ago`;
}

interface Props { orderId: string; }

export default function OrderTrackerWidget({ orderId }: Props) {
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    try {
      const o = await getOrder(orderId);
      setOrder(o);
      setError(null);
    } catch {
      setError('Could not load order. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  // Poll every 10 seconds
  useEffect(() => {
    fetchOrder();
    const iv = setInterval(fetchOrder, 10_000);
    return () => clearInterval(iv);
  }, [fetchOrder]);

  // Live update on socket events
  useEffect(() => {
    const onUpdate = () => fetchOrder();
    window.addEventListener('staff-order-event', onUpdate);
    return () => window.removeEventListener('staff-order-event', onUpdate);
  }, [fetchOrder]);

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 className="animate-spin text-saffron" size={28} />
    </div>
  );

  if (error || !order) return (
    <div className="text-center py-16 text-ink-soft text-sm">{error || 'Order not found.'}</div>
  );

  const activeStep = stepIndex(order.status);
  const isTerminal = TERMINAL.has(order.status);
  const isCancelled = order.status === 'cancelled';

  return (
    <div className="font-jakarta max-w-lg mx-auto p-4 flex flex-col gap-6">

      {/* Order Header */}
      <div className="bg-paper rounded-2xl border border-border shadow-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-ink-soft uppercase tracking-widest mb-1">Order</p>
            <h1 className="font-fraunces text-2xl font-bold text-ink">#{order.id.slice(0, 8).toUpperCase()}</h1>
            {order.table_name && (
              <p className="text-sm text-ink-soft mt-1">📍 {order.table_name}</p>
            )}
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1 text-xs text-ink-soft justify-end mb-1">
              <Clock size={11} /> <span>{timeAgo(order.created_at)}</span>
            </div>
            <p className="font-bold text-forest text-lg">₨ {Number(order.grand_total).toLocaleString()}</p>
            <p className="text-xs text-ink-soft">{order.items.reduce((s, i) => s + i.quantity, 0)} items</p>
          </div>
        </div>
      </div>

      {/* Progress Timeline */}
      {!isCancelled ? (
        <div className="bg-paper rounded-2xl border border-border shadow-card p-5">
          <h2 className="font-semibold text-ink text-sm mb-5 flex items-center gap-2">
            <Timer size={15} className="text-saffron" /> Live Order Status
          </h2>
          <div className="flex flex-col gap-0">
            {STEPS.map((step, idx) => {
              const isDone    = idx < activeStep;
              const isCurrent = idx === activeStep && !isTerminal;
              const Icon = step.icon;
              return (
                <div key={step.key} className="flex gap-4">
                  {/* Timeline line + dot */}
                  <div className="flex flex-col items-center">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-500 ${
                      isDone    ? 'bg-forest text-white' :
                      isCurrent ? 'bg-saffron text-white ring-4 ring-saffron/20 animate-pulse' :
                      'bg-paper-dark text-ink-soft/40 border-2 border-border'
                    }`}>
                      {isCurrent
                        ? <Loader2 size={16} className="animate-spin" />
                        : <Icon size={16} />
                      }
                    </div>
                    {idx < STEPS.length - 1 && (
                      <div className={`w-0.5 h-8 mt-1 rounded-full transition-all duration-500 ${isDone ? 'bg-forest' : 'bg-border'}`} />
                    )}
                  </div>
                  {/* Step label */}
                  <div className="pb-8 pt-1.5">
                    <p className={`font-semibold text-sm leading-tight ${isDone || isCurrent ? 'text-ink' : 'text-ink-soft/50'}`}>
                      {step.label}
                    </p>
                    {isCurrent && (
                      <p className="text-xs text-ink-soft mt-0.5">{step.desc}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {order.status === 'served' && (
            <div className="mt-2 rounded-xl bg-forest/5 border border-forest/20 px-4 py-3 text-sm text-forest font-semibold text-center">
              🎉 Enjoy your meal!
            </div>
          )}
        </div>
      ) : (
        <div className="bg-crimson/5 border border-crimson/20 rounded-2xl p-5 text-center">
          <p className="font-bold text-crimson text-lg">Order Cancelled</p>
          <p className="text-sm text-ink-soft mt-1">This order has been cancelled. Please contact your waiter.</p>
        </div>
      )}

      {/* Items List */}
      <div className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="font-semibold text-ink text-sm">Your Items</h2>
        </div>
        <div className="divide-y divide-border">
          {order.items.map(item => {
            const itemReady = item.status === 'ready' || item.status === 'served';
            return (
              <div key={item.id} className="px-5 py-3 flex items-center gap-3">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${itemReady ? 'bg-forest text-white' : 'bg-saffron text-white'}`}>
                  {itemReady ? '✓' : item.quantity}
                </div>
                <span className={`flex-1 text-sm font-semibold ${itemReady ? 'text-ink-soft line-through' : 'text-ink'}`}>
                  {item.name_en}
                </span>
                <span className="text-xs text-ink-soft font-medium capitalize">{item.status}</span>
              </div>
            );
          })}
        </div>
        <div className="px-5 py-3 border-t border-border flex justify-between">
          <span className="text-sm text-ink-soft font-medium">Total</span>
          <span className="font-bold text-ink">₨ {Number(order.grand_total).toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}
