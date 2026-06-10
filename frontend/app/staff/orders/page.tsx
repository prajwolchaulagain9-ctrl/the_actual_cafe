'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { listRecentOrders, type OrderResponse } from '@/lib/services/orderService';

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listRecentOrders({ limit: 50 })
      .then(setOrders)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-4 md:p-8 h-full flex flex-col absolute inset-0 md:static pb-20 md:pb-4 bg-paper">
      <h1 className="text-2xl font-bold text-ink mb-6">Recent Orders</h1>
      <div className="flex-1 bg-white rounded-2xl border border-border overflow-hidden overflow-x-auto shadow-sm">
        <table className="w-full text-left min-w-[600px]">
          <thead className="bg-paper border-b border-border text-sm text-ink-soft">
            <tr>
              <th className="p-4 font-semibold">Order ID</th>
              <th className="p-4 font-semibold">Table</th>
              <th className="p-4 font-semibold">Time</th>
              <th className="p-4 font-semibold">Items</th>
              <th className="p-4 font-semibold">Total</th>
              <th className="p-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-ink-soft">
                  <Loader2 size={18} className="animate-spin inline mr-2" /> Loading orders...
                </td>
              </tr>
            ) : orders.length ? orders.map((order) => (
              <tr key={order.id} className="border-b border-border last:border-0 hover:bg-paper-dark transition-colors">
                <td className="p-4 font-bold text-ink">{order.id}</td>
                <td className="p-4 text-ink-soft font-medium">{order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 8)}` : 'Takeaway')}</td>
                <td className="p-4 text-ink-soft font-medium">{new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                <td className="p-4 text-ink">{order.items.map(i => `${i.quantity}x ${i.name_en || `Item ${i.menu_item_id.slice(0, 8)}`}`).join(', ')}</td>
                <td className="p-4 font-bold text-ink">Rs {Number(order.grand_total).toLocaleString()}</td>
                <td className="p-4">
                  <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-forest-light text-forest flex items-center w-fit gap-1">
                    <CheckCircle2 size={12} /> {order.status}
                  </span>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan={6} className="p-8 text-center text-ink-soft">No orders have been recorded yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
