'use client';
import { useEffect, useState, useCallback } from 'react';
import { ChefHat, Clock, Loader2, CheckCircle2, Volume2, VolumeX } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { listRecentOrders, updateOrderStatus, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { Toast, type ToastType } from '@/components/shared';

function timerColor(createdAt: string): string {
  const mins = (Date.now() - Date.parse(createdAt)) / 60_000;
  if (mins > 10) return 'text-crimson';
  if (mins > 5) return 'text-amber-500';
  return 'text-forest';
}

function timeAgo(createdAt: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(createdAt)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h`;
}

export default function KitchenPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [newOrderIds, setNewOrderIds] = useState<Set<string>>(new Set());

  const notify = (msg: string, type: ToastType = 'success') => setToast({ msg, type });

  const loadOrders = useCallback(() => {
    listRecentOrders({ limit: 100 })
      .then((rows) => {
        const active = rows
          .filter((o) => o.status === 'pending' || o.status === 'preparing')
          .sort((a, b) => {
            if (a.status === 'preparing' && b.status !== 'preparing') return -1;
            if (b.status === 'preparing' && a.status !== 'preparing') return 1;
            return Date.parse(a.created_at) - Date.parse(b.created_at);
          });
        setOrders(active);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 20_000);
    return () => clearInterval(interval);
  }, [loadOrders]);

  useEffect(() => {
    const onOrderCreated = (e: Event) => {
      const detail = (e as CustomEvent).detail as { order_id?: string } | undefined;
      loadOrders();
      if (detail?.order_id) {
        setNewOrderIds((prev) => new Set(prev).add(detail.order_id!));
        setTimeout(() => setNewOrderIds((prev) => {
          const next = new Set(prev);
          next.delete(detail.order_id!);
          return next;
        }), 4000);
      }
      notify('New order arrived!');
      if (soundOn) {
        try {
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.value = 880;
          gain.gain.setValueAtTime(0.4, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.4);
        } catch { /* user hasn't interacted yet */ }
      }
    };
    const onAnyOrderEvent = () => loadOrders();

    window.addEventListener('staff-order-event', onOrderCreated as EventListener);
    window.addEventListener('staff-notification', onAnyOrderEvent);
    return () => {
      window.removeEventListener('staff-order-event', onOrderCreated as EventListener);
      window.removeEventListener('staff-notification', onAnyOrderEvent);
    };
  }, [loadOrders, soundOn]);

  const startPreparing = async (id: string) => {
    setMovingId(id);
    try {
      await updateOrderStatus(id, 'preparing' as OrderStatus);
      setOrders((cur) => cur.map((o) => o.id === id ? { ...o, status: 'preparing' as OrderStatus } : o));
      notify('Order moved to preparing.');
    } catch {
      notify('Failed to update order.', 'error');
    } finally {
      setMovingId(null);
    }
  };

  const markReady = async (id: string) => {
    setMovingId(id);
    try {
      await updateOrderStatus(id, 'ready' as OrderStatus);
      setOrders((cur) => cur.filter((o) => o.id !== id));
      notify('Order marked ready — waiter notified.');
    } catch {
      notify('Failed to update order.', 'error');
    } finally {
      setMovingId(null);
    }
  };

  return (
    <div className="absolute inset-0 md:static flex flex-col bg-paper pb-20 md:pb-0">
      <div className="px-4 md:px-8 pt-5 pb-4 border-b border-border bg-paper shrink-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-paper-dark rounded-xl p-2">
              <ChefHat size={20} className="text-ink" />
            </div>
            <div>
              <h1 className="font-fraunces text-xl md:text-3xl font-bold text-ink leading-tight">Incoming Orders</h1>
              <p className="text-ink-soft text-xs md:text-sm mt-0.5">Cook and mark ready</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {loading && <Loader2 size={15} className="animate-spin text-ink-soft" />}
            {orders.length > 0 && (
              <span className="bg-crimson text-white text-xs font-bold rounded-full min-w-[24px] h-[24px] flex items-center justify-center px-1.5">
                {orders.length}
              </span>
            )}
            <button
              onClick={() => setSoundOn((v) => !v)}
              title={soundOn ? 'Mute alerts' : 'Enable alerts'}
              className={`p-2 rounded-xl transition-colors ${soundOn ? 'bg-saffron/10 text-saffron' : 'text-ink-soft hover:bg-paper-dark'}`}
            >
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button onClick={loadOrders} className="text-ink-soft hover:bg-paper-dark rounded-xl px-3 py-2 text-sm font-semibold transition-colors">
              Refresh
            </button>
          </div>
        </div>
      </div>

      {loading && orders.length === 0 && (
        <div className="flex-1 flex flex-col gap-3 p-4 md:p-8">
          {[1, 2, 3].map((n) => (
            <div key={n} className="animate-pulse bg-paper-dark rounded-2xl h-40" />
          ))}
        </div>
      )}

      {!loading && orders.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center py-16 gap-3 text-center px-8">
          <div className="bg-paper-dark rounded-full p-6 text-ink-soft/60 mb-2">
            <ChefHat size={40} />
          </div>
          <p className="font-fraunces text-xl font-bold text-ink">Kitchen is clear</p>
          <p className="text-ink-soft text-sm">New orders will appear here automatically</p>
        </div>
      )}

      {!loading && orders.length > 0 && (
        <div className="flex-1 overflow-y-auto p-4 md:px-8 md:pt-6 flex flex-col gap-3 min-h-0">
          <AnimatePresence>
            {orders.map((order) => {
              const isNew = newOrderIds.has(order.id);
              return (
                <motion.div
                  layout
                  key={order.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0, scale: isNew ? [1, 1.02, 1] : 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className={`bg-paper rounded-2xl border border-border shadow-card overflow-hidden border-l-4 ${order.status === 'preparing' ? 'border-l-saffron' : 'border-l-amber-400'} ${isNew ? 'ring-2 ring-amber-400/60' : ''}`}
                >
                  <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-base text-ink font-jakarta">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </span>
                      <div className="flex items-center gap-1.5 mt-1">
                        <Clock size={12} className={timerColor(order.created_at)} />
                        <span className={`text-xs font-semibold ${timerColor(order.created_at)}`}>
                          {timeAgo(order.created_at)}
                        </span>
                        {order.status === 'preparing' && (
                          <span className="bg-saffron/15 text-saffron text-[10px] font-bold px-2 py-0.5 rounded-full ml-1">Preparing</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="bg-paper-dark rounded-full px-2.5 py-0.5 text-xs font-semibold text-ink-soft whitespace-nowrap block">
                        {order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 6)}` : 'Takeaway')}
                      </span>
                      <span className="text-xs text-ink-soft mt-0.5 block">
                        {order.items.reduce((s, i) => s + i.quantity, 0)} items
                      </span>
                    </div>
                  </div>

                  <div className="px-4 pb-3 flex flex-col gap-2">
                    {order.items.map((i) => (
                      <div key={i.id} className="flex flex-col gap-1">
                        <div className="flex items-center gap-2.5">
                          <span className="bg-saffron text-white rounded-full w-7 h-7 flex items-center justify-center text-xs font-bold shrink-0">
                            {i.quantity}
                          </span>
                          <span className="text-sm font-semibold text-ink flex-1">
                            {i.name_en || `Item #${i.menu_item_id.slice(0, 8)}`}
                          </span>
                        </div>
                        {i.special_instructions && (
                          <div className="ml-9">
                            <span className="inline-block bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 text-xs text-amber-700 font-medium">
                              {i.special_instructions}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                    {order.kitchen_notes && (
                      <div className="mt-1 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 text-xs text-amber-700">
                        <span className="font-semibold">Note: </span>{order.kitchen_notes}
                      </div>
                    )}
                  </div>

                  <div className="px-4 pb-4 flex gap-2">
                    {order.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => startPreparing(order.id)}
                          disabled={movingId === order.id}
                          className="flex-1 min-h-[44px] font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm disabled:opacity-60 bg-saffron hover:bg-saffron-dark text-white"
                        >
                          {movingId === order.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <><ChefHat size={15} /> Start Cooking</>
                          )}
                        </button>
                        <button
                          onClick={() => markReady(order.id)}
                          disabled={movingId === order.id}
                          className="min-h-[44px] px-4 font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm disabled:opacity-60 border border-forest text-forest hover:bg-forest/10"
                        >
                          <CheckCircle2 size={15} /> Ready
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => markReady(order.id)}
                        disabled={movingId === order.id}
                        className="flex-1 min-h-[44px] font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm disabled:opacity-60 bg-forest hover:bg-forest-dark text-white"
                      >
                        {movingId === order.id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <><CheckCircle2 size={15} /> Mark Ready</>
                        )}
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
          <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />
        </div>
      )}
    </div>
  );
}
