'use client';
import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { ChefHat, Clock, Loader2, Flame, CheckCircle2, UtensilsCrossed } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { io, Socket } from 'socket.io-client';
import { listRecentOrders, updateOrderStatus, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { Toast, type ToastType } from '@/components/shared';

export default function KitchenPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const loadOrders = useCallback(() => {
    listRecentOrders({ limit: 100 })
      .then((rows) => {
        const activeRows = rows.filter((order) => ['pending', 'confirmed', 'preparing'].includes(order.status));
        setOrders(activeRows.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOrders();
    // Poll every 20 seconds for new orders
    const interval = setInterval(loadOrders, 20_000);
    return () => clearInterval(interval);
  }, [loadOrders]);

  useEffect(() => {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:8000';
    const socket = io(socketUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      withCredentials: true,
      reconnectionAttempts: 5,
    });
    socket.on('order:created', () => {
      loadOrders();
      setToast({ msg: 'New order!', type: 'success' });
    });
    socketRef.current = socket;
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [loadOrders]);

  const moveOrder = async (id: string, newStatus: OrderStatus) => {
    setMovingId(id);
    try {
      const updated = await updateOrderStatus(id, newStatus);
      setOrders((cur) => cur.map((o) => (o.id === id ? updated : o)));
    } catch {
      setToast({ msg: 'Failed to update order status.', type: 'error' });
    } finally {
      setMovingId(null);
    }
  };

  const queue = useMemo(
    () =>
      [
        {
          key: 'pending',
          title: 'Pending',
          icon: <UtensilsCrossed size={16} />,
          colorLabel: 'text-crimson',
          borderAccent: 'border-l-crimson',
          headerBg: 'bg-crimson-light/30',
          headerText: 'text-crimson',
          countBg: 'bg-crimson text-white',
          orders: orders.filter((o) => o.status === 'pending' || o.status === 'confirmed'),
          action: {
            label: 'Start Cooking',
            nextStatus: 'preparing' as OrderStatus,
            cls: 'bg-turmeric hover:bg-saffron text-white',
            icon: <Flame size={15} />,
          },
          isPulsing: false,
        },
        {
          key: 'preparing',
          title: 'Preparing',
          icon: <Flame size={16} />,
          colorLabel: 'text-saffron',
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
      ] as const,
    [orders]
  );

  const timeAgo = (createdAt: string) => {
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(createdAt)) / 60_000));
    if (minutes < 1) return 'now';
    if (minutes < 60) return `${minutes} min ago`;
    return `${Math.floor(minutes / 60)}h ago`;
  };

  const totalActive = orders.length;

  return (
    <div className="absolute inset-0 md:static flex flex-col bg-paper pb-20 md:pb-0">
      {/* Page header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-paper-dark rounded-xl p-2.5">
              <ChefHat size={22} className="text-ink" />
            </div>
            <div>
              <h1 className="font-fraunces text-2xl md:text-3xl font-bold text-ink leading-tight">
                Kitchen Display
              </h1>
              <p className="text-ink-soft text-sm mt-0.5">Active orders</p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-1">
            {loading && <Loader2 size={16} className="animate-spin text-ink-soft" />}
            {totalActive > 0 && (
              <span className="bg-crimson text-white text-xs font-bold rounded-full min-w-[26px] h-[26px] flex items-center justify-center px-2">
                {totalActive}
              </span>
            )}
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
        <div className="flex-1 flex gap-4 px-5 md:px-8 pt-6 overflow-x-auto">
          {[1, 2].map((n) => (
            <div key={n} className="min-w-[300px] flex-1 flex flex-col gap-3">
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
          <p className="text-ink-soft text-sm">Orders will appear here when placed</p>
        </div>
      )}

      {/* Kanban board */}
      {!loading && totalActive > 0 && (
        <div className="flex-1 flex gap-4 px-5 md:px-8 pt-6 overflow-x-auto snap-x pb-6 min-h-0">
          {queue.map((column) => (
            <div
              key={column.key}
              className="snap-start min-w-[300px] flex-1 flex flex-col bg-paper rounded-2xl border border-border shadow-card overflow-hidden"
            >
              {/* Column header */}
              <div className={`p-4 border-b border-border ${column.headerBg} flex items-center justify-between shrink-0`}>
                <div className={`flex items-center gap-2 font-semibold text-sm ${column.headerText}`}>
                  {column.isPulsing ? (
                    <span className="relative flex items-center">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-50 bg-current" />
                      <span className="relative">{column.icon}</span>
                    </span>
                  ) : (
                    column.icon
                  )}
                  <span className="font-bold text-base">{column.title}</span>
                </div>
                <span className={`text-xs font-bold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1.5 ${column.countBg}`}>
                  {column.orders.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 min-h-0">
                <AnimatePresence>
                  {column.orders.map((order) => (
                    <motion.div
                      layout
                      key={order.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className={`bg-paper rounded-2xl border border-border shadow-card overflow-hidden border-l-4 ${column.borderAccent}`}
                    >
                      {/* Card header */}
                      <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-2">
                        <div>
                          <span className="font-bold text-base text-ink font-jakarta">
                            #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                          <div className="flex items-center gap-1.5 mt-1">
                            <Clock size={12} className="text-ink-soft" />
                            <span className="text-xs text-ink-soft">{timeAgo(order.created_at)}</span>
                          </div>
                        </div>
                        <span className="bg-paper-dark rounded-full px-2.5 py-0.5 text-xs font-semibold text-ink-soft whitespace-nowrap">
                          {order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 6)}` : 'Takeaway')}
                        </span>
                      </div>

                      {/* Items list */}
                      <div className="px-4 pb-3 flex flex-col gap-2">
                        {order.items.map((i) => (
                          <div key={i.id} className="flex flex-col gap-1">
                            <div className="flex items-center gap-2.5">
                              <span className="bg-saffron text-white rounded-full w-7 h-7 flex items-center justify-center text-xs font-bold shrink-0">
                                {i.quantity}
                              </span>
                              <span className="text-sm font-semibold text-ink">
                                {i.name_en || `Item #${i.menu_item_id.slice(0, 8)}`}
                              </span>
                            </div>
                            {i.special_instructions && (
                              <div className="ml-9">
                                <span className="inline-block bg-turmeric-light rounded-xl px-3 py-1.5 text-xs text-saffron font-medium">
                                  {i.special_instructions}
                                </span>
                              </div>
                            )}
                          </div>
                        ))}

                        {order.kitchen_notes && (
                          <div className="mt-1 bg-turmeric-light rounded-xl px-3 py-1.5 text-xs text-saffron">
                            <span className="font-semibold">Note: </span>
                            {order.kitchen_notes}
                          </div>
                        )}
                      </div>

                      {/* Action button */}
                      <div className="px-4 pb-4">
                        <button
                          onClick={() => moveOrder(order.id, column.action.nextStatus)}
                          disabled={movingId === order.id}
                          className={`w-full py-2.5 font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm disabled:opacity-60 ${column.action.cls}`}
                        >
                          {movingId === order.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <>
                              {column.action.icon}
                              {column.action.label}
                            </>
                          )}
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {/* Per-column empty state */}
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
