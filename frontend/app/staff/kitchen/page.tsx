'use client';
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { listRecentOrders, updateOrderStatus, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';

export default function KitchenPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = () => {
    setLoading(true);
    Promise.all([
      listRecentOrders({ status: 'pending', limit: 100 }),
      listRecentOrders({ status: 'confirmed', limit: 100 }),
      listRecentOrders({ status: 'preparing', limit: 100 }),
    ])
      .then((rows) => setOrders(rows.flat().sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const moveOrder = async (id: string, newStatus: OrderStatus) => {
    const updated = await updateOrderStatus(id, newStatus);
    if (newStatus === 'ready') {
      setOrders((current) => current.filter((order) => order.id !== id));
      return;
    }
    setOrders((current) => current.map((order) => order.id === id ? updated : order));
  };

  const queue = useMemo(() => [
    { key: 'pending', title: 'Pending', orders: orders.filter((o) => o.status === 'pending' || o.status === 'confirmed') },
    { key: 'preparing', title: 'Preparing', orders: orders.filter((o) => o.status === 'preparing') },
  ] as const, [orders]);

  const timeAgo = (createdAt: string) => {
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(createdAt)) / 60000));
    if (minutes < 1) return 'now';
    if (minutes < 60) return `${minutes}m ago`;
    return `${Math.floor(minutes / 60)}h ago`;
  };

  return (
    <div className="p-4 h-full flex flex-col absolute inset-0 md:static pb-20 md:pb-4">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-ink">Kitchen Display</h1>
        {loading && <Loader2 size={20} className="animate-spin text-ink-soft" />}
      </div>
      <div className="flex-1 flex gap-4 overflow-x-auto snap-x hide-scrollbar pb-4">
        {queue.map((column) => (
          <div key={column.key} className="snap-start min-w-[300px] flex-1 bg-paper-dark rounded-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4 shrink-0">
              <h2 className={`font-bold flex items-center gap-2 ${column.key === 'pending' ? 'text-crimson' : 'text-saffron'}`}>
                <Clock size={18} /> {column.title}
              </h2>
              <span className="bg-white text-ink-soft px-2 py-0.5 rounded-md text-sm font-bold">
                {column.orders.length}
              </span>
            </div>
            <div className="flex-1 overflow-auto flex flex-col gap-3 pb-4">
              <AnimatePresence>
                {column.orders.map((order) => (
                  <motion.div layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} key={order.id} className={`bg-white p-4 rounded-xl shadow-sm border-l-4 ${column.key === 'pending' ? 'border-crimson' : 'border-saffron'}`}>
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <span className="font-bold text-lg block">{order.id}</span>
                        <span className="text-xs text-ink-soft">{order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 8)}` : 'Takeaway')}</span>
                      </div>
                      <span className={`text-xs font-medium px-2 py-1 rounded ${column.key === 'pending' ? 'text-crimson bg-crimson-light' : 'text-saffron bg-saffron-light'}`}>{timeAgo(order.created_at)}</span>
                    </div>
                    {order.items.map((i) => (
                      <div key={i.id} className="text-[15px] font-semibold mb-1 text-ink">{i.quantity}x {i.name_en || `Item ${i.menu_item_id.slice(0, 8)}`}</div>
                    ))}
                    {order.kitchen_notes && <p className="mt-2 text-xs text-ink-soft">{order.kitchen_notes}</p>}
                    {column.key === 'pending' ? (
                      <button onClick={() => moveOrder(order.id, 'preparing')} className="mt-4 w-full py-3 bg-saffron-light text-saffron-dark font-bold rounded-xl active:bg-saffron active:text-white transition-colors">
                        Start Preparing
                      </button>
                    ) : (
                      <button onClick={() => moveOrder(order.id, 'ready')} className="mt-4 w-full py-3 bg-forest text-white font-bold rounded-xl flex items-center justify-center gap-2 active:bg-forest-dark transition-colors">
                        <CheckCircle2 size={18} /> Mark Ready
                      </button>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
              {!loading && column.orders.length === 0 && (
                <div className="rounded-xl border border-border bg-white p-4 text-sm text-ink-soft">No orders in this lane.</div>
              )}
            </div>
          </div>
        ))}

      </div>
    </div>
  );
}
