'use client';
import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  ChefHat, Clock, Loader2, Flame, CheckCircle2, UtensilsCrossed,
  Bell, UserCheck, Volume2, VolumeX,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  listRecentOrders, updateOrderStatus, updateOrderItemStatus,
  type OrderResponse, type OrderStatus, type OrderItemStatus
} from '@/lib/services/orderService';
import { Toast, type ToastType } from '@/components/shared';

// ─── Timer colour: green → yellow (>5m) → red (>10m) ─────────────────────────
function timerColor(createdAt: string): string {
  const mins = (Date.now() - Date.parse(createdAt)) / 60_000;
  if (mins > 10) return 'text-crimson';
  if (mins > 5)  return 'text-amber-500';
  return 'text-forest';
}

function timeAgo(createdAt: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(createdAt)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h`;
}

export default function KitchenPage() {
  const [orders, setOrders]     = useState<OrderResponse[]>([]);
  const [loading, setLoading]   = useState(true);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const [toast, setToast]       = useState<{ msg: string; type: ToastType } | null>(null);
  const [mobileCol, setMobileCol] = useState<'pending' | 'confirmed' | 'preparing'>('pending');
  const [soundOn, setSoundOn]   = useState(true);
  const [newOrderIds, setNewOrderIds] = useState<Set<string>>(new Set());

  const notify = (msg: string, type: ToastType = 'success') => setToast({ msg, type });

  const loadOrders = useCallback(() => {
    listRecentOrders({ limit: 100 })
      .then((rows) => {
        const activeRows = rows
          .filter((o) => ['pending', 'confirmed', 'preparing'].includes(o.status))
          .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
        setOrders(activeRows);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 20_000);
    return () => clearInterval(interval);
  }, [loadOrders]);

  // ── Listen for real-time order events ────────────────────────────────────────
  useEffect(() => {
    const onOrderCreated = (e: Event) => {
      const detail = (e as CustomEvent).detail as { order_id?: string } | undefined;
      loadOrders();
      // Highlight new card
      if (detail?.order_id) {
        setNewOrderIds((prev) => new Set(prev).add(detail.order_id!));
        setTimeout(() => setNewOrderIds((prev) => {
          const next = new Set(prev);
          next.delete(detail.order_id!);
          return next;
        }), 4000);
      }
      notify('New order arrived!');
      // Audible alert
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
        } catch { /* user hasn't interacted with page yet */ }
      }
    };
    const onAnyOrderEvent = () => { loadOrders(); notify('Order queue updated.'); };

    window.addEventListener('staff-order-event', onOrderCreated as EventListener);
    window.addEventListener('staff-notification', onAnyOrderEvent);
    return () => {
      window.removeEventListener('staff-order-event', onOrderCreated as EventListener);
      window.removeEventListener('staff-notification', onAnyOrderEvent);
    };
  }, [loadOrders, soundOn]);

  const moveOrder = async (id: string, newStatus: OrderStatus) => {
    setMovingId(id);
    try {
      const updated = await updateOrderStatus(id, newStatus);
      setOrders((cur) => {
        // Remove from board if transitioning out of kitchen statuses
        if (!['pending', 'confirmed', 'preparing'].includes(updated.status)) {
          return cur.filter((o) => o.id !== id);
        }
        return cur.map((o) => (o.id === id ? updated : o));
      });
    } catch {
      notify('Failed to update order status.', 'error');
    } finally {
      setMovingId(null);
    }
  };

  const toggleItemStatus = async (orderId: string, itemId: string, currentStatus: string) => {
    setTogglingItemId(itemId);
    const nextStatus = currentStatus === 'ready' || currentStatus === 'served' ? 'preparing' : 'ready';
    try {
      const updated = await updateOrderItemStatus(orderId, itemId, nextStatus as OrderItemStatus);
      setOrders((cur) => {
        if (!['pending', 'confirmed', 'preparing'].includes(updated.status)) {
          return cur.filter((o) => o.id !== orderId);
        }
        return cur.map((o) => (o.id === orderId ? updated : o));
      });
    } catch {
      notify('Failed to update item status.', 'error');
    } finally {
      setTogglingItemId(null);
    }
  };

  const queue = useMemo(() => [
    {
      key: 'pending' as const,
      title: 'New Orders',
      icon: <Bell size={16} />,
      borderAccent: 'border-l-amber-400',
      headerBg: 'bg-amber-50',
      headerText: 'text-amber-600',
      countBg: 'bg-amber-500 text-white',
      orders: orders.filter((o) => o.status === 'pending'),
      action: {
        label: 'Accept & Send',
        nextStatus: 'confirmed' as OrderStatus,
        cls: 'bg-saffron hover:bg-amber-600 text-white',
        icon: <UserCheck size={15} />,
      },
      isPulsing: true,
    },
    {
      key: 'confirmed' as const,
      title: 'In Queue',
      icon: <UtensilsCrossed size={16} />,
      borderAccent: 'border-l-crimson',
      headerBg: 'bg-crimson-light/30',
      headerText: 'text-crimson',
      countBg: 'bg-crimson text-white',
      orders: orders.filter((o) => o.status === 'confirmed'),
      action: {
        label: 'Start Cooking',
        nextStatus: 'preparing' as OrderStatus,
        cls: 'bg-orange-500 hover:bg-orange-600 text-white',
        icon: <Flame size={15} />,
      },
      isPulsing: false,
    },
    {
      key: 'preparing' as const,
      title: 'Preparing',
      icon: <Flame size={16} />,
      borderAccent: 'border-l-saffron',
      headerBg: 'bg-saffron-light/50',
      headerText: 'text-saffron',
      countBg: 'bg-saffron text-white',
      orders: orders.filter((o) => o.status === 'preparing'),
      action: {
        label: 'Mark Ready',
        nextStatus: 'ready' as OrderStatus,
        cls: 'bg-forest hover:bg-forest-dark text-white',
        icon: <CheckCircle2 size={15} />,
      },
      isPulsing: true,
    },
  ] as const, [orders]);

  const totalActive = orders.length;
  const activeColumn = queue.find((c) => c.key === mobileCol) ?? queue[0];

  const renderOrderCard = (order: OrderResponse, column: (typeof queue)[number]) => {
    const isNew = newOrderIds.has(order.id);
    return (
      <motion.div
        layout
        key={order.id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0, scale: isNew ? [1, 1.02, 1] : 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className={`bg-paper rounded-2xl border border-border shadow-card overflow-hidden border-l-4 ${column.borderAccent} ${isNew ? 'ring-2 ring-amber-400/60' : ''}`}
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
          {order.items.map((i) => {
            const isItemReady = i.status === 'ready' || i.status === 'served';
            const showToggle = column.key === 'preparing';

            return (
              <div key={i.id} className="flex flex-col gap-1">
                <div
                  className={`flex items-center gap-2.5 ${showToggle ? 'cursor-pointer hover:bg-paper-dark p-1.5 -ml-1.5 rounded-xl transition-colors' : ''} ${isItemReady ? 'opacity-50' : ''}`}
                  onClick={() => { if (showToggle) toggleItemStatus(order.id, i.id, i.status); }}
                >
                  {showToggle ? (
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${isItemReady ? 'bg-forest text-white' : 'bg-paper-dark border-2 border-border text-transparent hover:border-saffron'}`}>
                      {togglingItemId === i.id ? <Loader2 size={12} className="animate-spin text-ink" /> : <CheckCircle2 size={14} className={isItemReady ? 'text-white' : 'opacity-0'} />}
                    </div>
                  ) : (
                    <span className="bg-saffron text-white rounded-full w-7 h-7 flex items-center justify-center text-xs font-bold shrink-0">
                      {i.quantity}
                    </span>
                  )}
                  
                  <span className={`text-sm font-semibold text-ink flex-1 ${isItemReady ? 'line-through text-ink-soft' : ''}`}>
                    {showToggle && !isItemReady && i.quantity > 1 ? `${i.quantity}× ` : ''}{i.name_en || `Item #${i.menu_item_id.slice(0, 8)}`}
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
            );
          })}
          {order.kitchen_notes && (
            <div className="mt-1 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 text-xs text-amber-700">
              <span className="font-semibold">Note: </span>{order.kitchen_notes}
            </div>
          )}
        </div>

        <div className="px-4 pb-4">
          <button
            onClick={() => moveOrder(order.id, column.action.nextStatus)}
            disabled={movingId === order.id}
            className={`w-full min-h-[44px] font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm disabled:opacity-60 ${column.action.cls}`}
          >
            {movingId === order.id ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <>{column.action.icon} {column.action.label}</>
            )}
          </button>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="absolute inset-0 md:static flex flex-col bg-paper pb-20 md:pb-0">
      {/* Page header */}
      <div className="px-4 md:px-8 pt-5 pb-4 border-b border-border bg-paper shrink-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-paper-dark rounded-xl p-2">
              <ChefHat size={20} className="text-ink" />
            </div>
            <div>
              <h1 className="font-fraunces text-xl md:text-3xl font-bold text-ink leading-tight">
                Kitchen Display
              </h1>
              <p className="text-ink-soft text-xs md:text-sm mt-0.5">
                Live order board
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {loading && <Loader2 size={15} className="animate-spin text-ink-soft" />}
            {totalActive > 0 && (
              <span className="bg-crimson text-white text-xs font-bold rounded-full min-w-[24px] h-[24px] flex items-center justify-center px-1.5">
                {totalActive}
              </span>
            )}
            {/* Sound toggle */}
            <button
              onClick={() => setSoundOn((v) => !v)}
              title={soundOn ? 'Mute alerts' : 'Enable alerts'}
              className={`p-2 rounded-xl transition-colors ${soundOn ? 'bg-saffron/10 text-saffron' : 'text-ink-soft hover:bg-paper-dark'}`}
            >
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              onClick={loadOrders}
              className="text-ink-soft hover:bg-paper-dark rounded-xl px-3 py-2 text-sm font-semibold transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && orders.length === 0 && (
        <div className="flex-1 flex flex-col md:flex-row gap-4 p-4 md:px-8 md:pt-6 overflow-hidden">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex-1 flex flex-col gap-3">
              <div className="animate-pulse bg-paper-dark rounded-2xl h-10 w-36" />
              {[1, 2].map((m) => (
                <div key={m} className="animate-pulse bg-paper-dark rounded-2xl h-40" />
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Global empty state */}
      {!loading && totalActive === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center py-16 gap-3 text-center px-8">
          <div className="bg-paper-dark rounded-full p-6 text-ink-soft/60 mb-2">
            <ChefHat size={40} />
          </div>
          <p className="font-fraunces text-xl font-bold text-ink">Kitchen is clear</p>
          <p className="text-ink-soft text-sm">New orders will appear here automatically</p>
        </div>
      )}

      {/* Mobile: column tabs */}
      {!loading && totalActive > 0 && (
        <div className="md:hidden flex shrink-0 border-b border-border">
          {queue.map((col) => (
            <button
              key={col.key}
              onClick={() => setMobileCol(col.key)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-bold transition-colors border-b-2 ${
                mobileCol === col.key
                  ? `${col.headerText} border-current`
                  : 'text-ink-soft border-transparent'
              }`}
            >
              {col.isPulsing && col.orders.length > 0 ? (
                <span className="relative flex items-center">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-50 bg-current" />
                  <span className="relative">{col.icon}</span>
                </span>
              ) : col.icon}
              {col.title}
              <span className={`text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center ${col.countBg}`}>
                {col.orders.length}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Mobile: single column list */}
      {!loading && totalActive > 0 && (
        <div className="md:hidden flex-1 overflow-y-auto p-3 flex flex-col gap-3 min-h-0">
          <AnimatePresence>
            {activeColumn.orders.map((order) => renderOrderCard(order, activeColumn))}
          </AnimatePresence>
          {activeColumn.orders.length === 0 && (
            <div className="flex flex-col items-center justify-center py-14 gap-2 text-center">
              <div className="bg-paper-dark rounded-full p-4 text-ink-soft/60 mb-1">
                <ChefHat size={24} />
              </div>
              <p className="text-sm text-ink-soft font-medium">No orders in {activeColumn.title.toLowerCase()}</p>
            </div>
          )}
        </div>
      )}

      {/* Desktop: 3-column Kanban */}
      {!loading && totalActive > 0 && (
        <div className="hidden md:flex flex-1 gap-4 px-8 pt-6 overflow-x-auto snap-x pb-6 min-h-0">
          {queue.map((column) => (
            <div
              key={column.key}
              className="snap-start min-w-[280px] flex-1 flex flex-col bg-paper rounded-2xl border border-border shadow-card overflow-hidden"
            >
              <div className={`p-4 border-b border-border ${column.headerBg} flex items-center justify-between shrink-0`}>
                <div className={`flex items-center gap-2 font-semibold text-sm ${column.headerText}`}>
                  {column.isPulsing && column.orders.length > 0 ? (
                    <span className="relative flex items-center">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-50 bg-current" />
                      <span className="relative">{column.icon}</span>
                    </span>
                  ) : column.icon}
                  <span className="font-bold text-base">{column.title}</span>
                </div>
                <span className={`text-xs font-bold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1.5 ${column.countBg}`}>
                  {column.orders.length}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 min-h-0">
                <AnimatePresence>
                  {column.orders.map((order) => renderOrderCard(order, column))}
                </AnimatePresence>
                {column.orders.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
                    <div className="bg-paper-dark rounded-full p-4 text-ink-soft/60 mb-1">
                      <ChefHat size={24} />
                    </div>
                    <p className="text-sm text-ink-soft font-medium">No orders here</p>
                  </div>
                )}
              </div>
            </div>
          ))}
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
