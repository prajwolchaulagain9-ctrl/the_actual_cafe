'use client';
import { useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const mockOrders = [
  { id: 'ORD-147', status: 'pending', items: [{ name: 'Everest Cappuccino', qty: 2 }], time: '2m ago', table: 'T-04' },
  { id: 'ORD-148', status: 'preparing', items: [{ name: 'Momo Set', qty: 1 }], time: '5m ago', table: 'T-09' },
];

export default function KitchenPage() {
  const [orders, setOrders] = useState(mockOrders);

  const moveOrder = (id: string, newStatus: string) => {
    if (newStatus === 'done') {
      setOrders(orders.filter(o => o.id !== id));
      return;
    }
    setOrders(orders.map(o => o.id === id ? { ...o, status: newStatus } : o));
  };

  const queue = [
    { key: 'pending', title: 'Pending', accent: 'crimson', orders: orders.filter((o) => o.status === 'pending') },
    { key: 'preparing', title: 'Preparing', accent: 'saffron', orders: orders.filter((o) => o.status === 'preparing') },
  ] as const;

  return (
    <div className="p-4 h-full flex flex-col absolute inset-0 md:static pb-20 md:pb-4">
      <h1 className="text-2xl font-bold text-ink mb-6">Kitchen Display</h1>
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
                        <span className="text-xs text-ink-soft">{order.table}</span>
                      </div>
                      <span className={`text-xs font-medium px-2 py-1 rounded ${column.key === 'pending' ? 'text-crimson bg-crimson-light' : 'text-saffron bg-saffron-light'}`}>{order.time}</span>
                    </div>
                    {order.items.map((i, idx) => (
                      <div key={idx} className="text-[15px] font-semibold mb-1 text-ink">{i.qty}x {i.name}</div>
                    ))}
                    {column.key === 'pending' ? (
                      <button onClick={() => moveOrder(order.id, 'preparing')} className="mt-4 w-full py-3 bg-saffron-light text-saffron-dark font-bold rounded-xl active:bg-saffron active:text-white transition-colors">
                        Start Preparing
                      </button>
                    ) : (
                      <button onClick={() => moveOrder(order.id, 'done')} className="mt-4 w-full py-3 bg-forest text-white font-bold rounded-xl flex items-center justify-center gap-2 active:bg-forest-dark transition-colors">
                        <CheckCircle2 size={18} /> Mark Ready
                      </button>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        ))}

      </div>
    </div>
  );
}
