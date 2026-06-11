'use client';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { Bell, CheckCircle2, Clock, Loader2, UtensilsCrossed } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { listRecentOrders, updateOrderStatus, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { Toast, type ToastType } from '@/components/shared';

type WaiterAlert = { order_id: string; table_name: string | null; message: string; ts: number };

export default function KitchenPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [waiterAlerts, setWaiterAlerts] = useState<WaiterAlert[]>([]);

  const loadOrders = useCallback(() => {
    Promise.all([
      listRecentOrders({ status: 'pending', limit: 100 }),
      listRecentOrders({ status: 'confirmed', limit: 100 }),
      listRecentOrders({ status: 'preparing', limit: 100 }),
      listRecentOrders({ status: 'ready', limit: 100 }),
    ])
      .then((rows) =>
        setOrders(rows.flat().sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)))
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOrders();
    // Poll every 20 seconds for new orders
    const interval = setInterval(loadOrders, 20_000);
    return () => clearInterval(interval);
  }, [loadOrders]);

  // Auto-dismiss waiter alerts after 60 seconds
  useEffect(() => {
    if (waiterAlerts.length === 0) return;
    const t = setTimeout(() => {
      setWaiterAlerts((prev) => prev.filter((a) => Date.now() - a.ts < 60_000));
    }, 5_000);
    return () => clearTimeout(t);
  }, [waiterAlerts]);

  const moveOrder = async (id: string, newStatus: OrderStatus) => {
    setMovingId(id);
    try {
      const updated = await updateOrderStatus(id, newStatus);
      if (newStatus === 'served') {
        setOrders((cur) => cur.filter((o) => o.id !== id));
        setToast({ msg: `Order #${id.slice(0, 8)} marked as Served`, type: 'success' });
        return;
      }
      setOrders((cur) => cur.map((o) => (o.id === id ? updated : o)));
    } catch {
      setToast({ msg: 'Failed to update order status.', type: 'error' });
    } finally {
      setMovingId(null);
    }
  };

  const dismissAlert = (ts: number) => {
    setWaiterAlerts((prev) => prev.filter((a) => a.ts !== ts));
  };

  const queue = useMemo(
    () =>
      [
        {
          key: 'pending',
          title: 'Pending',
          color: 'text-crimson',
          border: 'border-crimson',
          bg: 'bg-crimson-light',
          orders: orders.filter((o) => o.status === 'pending' || o.status === 'confirmed'),
          action: { label: 'Start Preparing', nextStatus: 'preparing' as OrderStatus, cls: 'bg-saffron-light text-saffron-dark hover:bg-saffron hover:text-white' },
        },
        {
          key: 'preparing',
          title: 'Preparing',
          color: 'text-saffron',
          border: 'border-saffron',
          bg: 'bg-saffron-light',
          orders: orders.filter((o) => o.status === 'preparing'),
          action: { label: 'Mark Ready', nextStatus: 'ready' as OrderStatus, cls: 'bg-forest text-white hover:bg-forest-dark' },
        },
        {
          key: 'ready',
          title: 'Ready to Serve',
          color: 'text-forest',
          border: 'border-forest',
          bg: 'bg-forest-light',
          orders: orders.filter((o) => o.status === 'ready'),
          action: { label: 'Mark Served ✓', nextStatus: 'served' as OrderStatus, cls: 'bg-ink text-white hover:bg-ink/80' },
        },
      ] as const,
    [orders]
  );

  const timeAgo = (createdAt: string) => {
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(createdAt)) / 60_000));
    if (minutes < 1) return 'now';
    if (minutes < 60) return `${minutes}m ago`;
    return `${Math.floor(minutes / 60)}h ago`;
  };

  return (
    <div className="p-4 h-full flex flex-col absolute inset-0 md:static pb-20 md:pb-4">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between shrink-0">
        <h1 className="text-2xl font-bold text-ink">Kitchen Display</h1>
        <div className="flex items-center gap-3">
          {loading && <Loader2 size={18} className="animate-spin text-ink-soft" />}
          <button
            onClick={loadOrders}
            className="text-xs text-ink-soft border border-border rounded-lg px-2 py-1 hover:bg-paper-dark transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Waiter call alerts */}
      <AnimatePresence>
        {waiterAlerts.map((alert) => (
          <motion.div
            key={alert.ts}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-3 bg-turmeric-light border border-turmeric/40 rounded-xl px-4 py-3 flex items-center gap-3 shrink-0"
          >
            <Bell size={20} className="text-turmeric shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-ink text-sm">{alert.message}</p>
              {alert.table_name && <p className="text-xs text-ink-soft">Table: {alert.table_name}</p>}
            </div>
            <button onClick={() => dismissAlert(alert.ts)} className="text-ink-soft text-xs hover:text-ink shrink-0">
              Dismiss
            </button>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* 3-column board */}
      <div className="flex-1 flex gap-4 overflow-x-auto snap-x hide-scrollbar pb-4">
        {queue.map((column) => (
          <div key={column.key} className="snap-start min-w-[280px] flex-1 bg-paper-dark rounded-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4 shrink-0">
              <h2 className={`font-bold flex items-center gap-2 ${column.color}`}>
                {column.key === 'ready' ? <UtensilsCrossed size={18} /> : <Clock size={18} />}
                {column.title}
              </h2>
              <span className="bg-white text-ink-soft px-2 py-0.5 rounded-md text-sm font-bold">
                {column.orders.length}
              </span>
            </div>

            <div className="flex-1 overflow-auto flex flex-col gap-3 pb-4">
              <AnimatePresence>
                {column.orders.map((order) => (
                  <motion.div
                    layout
                    key={order.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className={`bg-white p-4 rounded-xl shadow-sm border-l-4 ${column.border}`}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <span className="font-bold text-base block">#{order.id.slice(0, 8)}</span>
                        <span className="text-xs text-ink-soft">
                          {order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 8)}` : 'Takeaway')}
                        </span>
                      </div>
                      <span className={`text-xs font-medium px-2 py-1 rounded ${column.bg} ${column.color}`}>
                        {timeAgo(order.created_at)}
                      </span>
                    </div>

                    {order.items.map((i) => (
                      <div key={i.id} className="text-[15px] font-semibold mb-1 text-ink">
                        {i.quantity}x {i.name_en || `Item #${i.menu_item_id.slice(0, 8)}`}
                        {i.special_instructions && (
                          <span className="block text-xs text-ink-soft font-normal">→ {i.special_instructions}</span>
                        )}
                      </div>
                    ))}

                    {order.kitchen_notes && (
                      <p className="mt-2 text-xs text-ink-soft italic border-t border-border pt-2">{order.kitchen_notes}</p>
                    )}

                    <button
                      onClick={() => moveOrder(order.id, column.action.nextStatus)}
                      disabled={movingId === order.id}
                      className={`mt-4 w-full py-3 font-bold rounded-xl flex items-center justify-center gap-2 transition-colors ${column.action.cls} disabled:opacity-60`}
                    >
                      {movingId === order.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : column.key === 'ready' ? (
                        <><CheckCircle2 size={16} /> {column.action.label}</>
                      ) : (
                        column.action.label
                      )}
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>

              {!loading && column.orders.length === 0 && (
                <div className="rounded-xl border border-border bg-white p-4 text-sm text-ink-soft text-center">
                  No orders in this lane.
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
