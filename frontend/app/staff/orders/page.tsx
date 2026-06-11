'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { listRecentOrders, updateOrderStatus, type OrderResponse } from '@/lib/services/orderService';
import { StatusBadge, Toast, type ToastType } from '@/components/shared';

const STATUS_COLOR: Record<string, string> = {
  pending: 'text-crimson bg-crimson-light',
  confirmed: 'text-saffron bg-saffron-light',
  preparing: 'text-saffron bg-saffron-light',
  ready: 'text-forest bg-forest-light',
  served: 'text-ink-soft bg-paper-dark',
  billed: 'text-ink-soft bg-paper-dark',
  cancelled: 'text-crimson/60 bg-crimson-light/50',
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);

  const loadOrders = () => {
    setLoading(true);
    listRecentOrders({ limit: 50 })
      .then(setOrders)
      .catch(() => setToast({ msg: 'Failed to load orders.', type: 'error' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadOrders(); }, []);

  const handleMarkServed = async (orderId: string) => {
    setMovingId(orderId);
    try {
      const updated = await updateOrderStatus(orderId, 'served');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setToast({ msg: `Order #${orderId.slice(0, 8)} marked as Served`, type: 'success' });
    } catch {
      setToast({ msg: 'Could not update order status.', type: 'error' });
    } finally {
      setMovingId(null);
    }
  };

  return (
    <div className="p-4 md:p-8 h-full flex flex-col absolute inset-0 md:static pb-20 md:pb-4 bg-paper">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-ink">Recent Orders</h1>
        <button
          onClick={loadOrders}
          disabled={loading}
          className="flex items-center gap-1.5 text-sm text-ink-soft border border-border rounded-lg px-3 py-1.5 hover:bg-paper-dark transition-colors disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="flex-1 bg-white rounded-2xl border border-border overflow-hidden overflow-x-auto shadow-sm">
        <table className="w-full text-left min-w-[700px]">
          <thead className="bg-paper border-b border-border text-sm text-ink-soft">
            <tr>
              <th className="p-4 font-semibold">Order</th>
              <th className="p-4 font-semibold">Table</th>
              <th className="p-4 font-semibold">Time</th>
              <th className="p-4 font-semibold">Items</th>
              <th className="p-4 font-semibold">Total</th>
              <th className="p-4 font-semibold">Status</th>
              <th className="p-4 font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="text-sm divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-ink-soft">
                  <Loader2 size={18} className="animate-spin inline mr-2" /> Loading orders…
                </td>
              </tr>
            ) : orders.length ? (
              orders.map((order) => (
                <tr key={order.id} className="hover:bg-paper-dark transition-colors">
                  <td className="p-4 font-bold text-ink font-mono text-xs">
                    #{order.id.slice(0, 8)}
                  </td>
                  <td className="p-4 text-ink-soft font-medium">
                    {order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 8)}` : 'Takeaway')}
                  </td>
                  <td className="p-4 text-ink-soft font-medium whitespace-nowrap">
                    {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="p-4 text-ink max-w-[200px]">
                    <span className="line-clamp-2">
                      {order.items.map((i) => `${i.quantity}× ${i.name_en || `Item #${i.menu_item_id.slice(0, 8)}`}`).join(', ')}
                    </span>
                  </td>
                  <td className="p-4 font-bold text-ink whitespace-nowrap">
                    ₨ {Number(order.grand_total).toLocaleString()}
                  </td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center w-fit gap-1 ${STATUS_COLOR[order.status] || 'text-ink-soft bg-paper-dark'}`}>
                      <CheckCircle2 size={12} />
                      {order.status}
                    </span>
                  </td>
                  <td className="p-4">
                    {order.status === 'ready' && (
                      <button
                        onClick={() => handleMarkServed(order.id)}
                        disabled={movingId === order.id}
                        className="px-3 py-1.5 bg-ink text-white text-xs font-bold rounded-lg hover:bg-ink/80 transition-colors disabled:opacity-50 flex items-center gap-1 whitespace-nowrap"
                      >
                        {movingId === order.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={12} />
                        )}
                        Mark Served
                      </button>
                    )}
                    {order.status === 'preparing' && (
                      <button
                        onClick={async () => {
                          setMovingId(order.id);
                          try {
                            const updated = await updateOrderStatus(order.id, 'ready');
                            setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
                          } catch { setToast({ msg: 'Could not update status.', type: 'error' }); }
                          finally { setMovingId(null); }
                        }}
                        disabled={movingId === order.id}
                        className="px-3 py-1.5 bg-forest text-white text-xs font-bold rounded-lg hover:bg-forest-dark transition-colors disabled:opacity-50 whitespace-nowrap flex items-center gap-1"
                      >
                        {movingId === order.id ? <Loader2 size={12} className="animate-spin" /> : null}
                        Mark Ready
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="p-8 text-center text-ink-soft">
                  No orders have been recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
