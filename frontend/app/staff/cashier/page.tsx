'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, DollarSign, RefreshCw, Banknote, Smartphone, Building2 } from 'lucide-react';
import { io } from 'socket.io-client';
import { listRecentOrders, payOrder, type OrderResponse, type PaymentMethod } from '@/lib/services/orderService';
import { Toast, type ToastType } from '@/components/shared';

const STATUS_COLOR: Record<string, string> = {
  pending: 'text-crimson bg-crimson-light',
  confirmed: 'text-saffron bg-saffron-light',
  preparing: 'text-saffron bg-saffron-light',
  ready: 'text-forest bg-forest-light',
  served: 'text-saffron bg-saffron-light',
  billed: 'text-ink-soft bg-paper-dark',
  completed: 'text-forest bg-forest-light',
  cancelled: 'text-crimson/60 bg-crimson-light/50',
};

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; icon: React.ElementType; }[] = [
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'esewa', label: 'eSewa', icon: Smartphone },
  { value: 'bank', label: 'Bank Transfer', icon: Building2 },
];

export default function CashierPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);

  const loadOrders = () => {
    setLoading(true);
    listRecentOrders({ limit: 50 })
      .then(setOrders)
      .catch(() => setToast({ msg: 'Failed to load orders.', type: 'error' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadOrders(); }, []);

  useEffect(() => {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:8000';
    const socket = io(socketUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      withCredentials: true,
      reconnectionAttempts: 5,
    });
    socket.on('order:ready', () => loadOrders());
    socket.on('notification:new', () => loadOrders());
    return () => { socket.disconnect(); };
  }, []);

  const handleComplete = async (orderId: string, paymentMethod: PaymentMethod) => {
    setPayingId(orderId);
    try {
      const updated = await payOrder(orderId, paymentMethod);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      const shortId = orderId.slice(0, 8);
      const methodLabel = PAYMENT_OPTIONS.find((p) => p.value === paymentMethod)?.label || paymentMethod;
      setToast({ msg: `Order #${shortId} completed via ${methodLabel}.`, type: 'success' });
    } catch {
      setToast({ msg: 'Could not process payment.', type: 'error' });
    } finally {
      setPayingId(null);
    }
  };

  const servedOrders = orders.filter((o) => o.status === 'served');
  const recentOrders = orders.filter((o) => ['completed', 'billed', 'cancelled'].includes(o.status)).slice(0, 10);

  return (
    <div className="p-4 md:p-8 h-full flex flex-col absolute inset-0 md:static pb-20 md:pb-4 bg-paper">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
          <DollarSign size={24} className="text-forest" /> Cashier
        </h1>
        <button
          onClick={loadOrders}
          disabled={loading}
          className="flex items-center gap-1.5 text-sm text-ink-soft border border-border rounded-lg px-3 py-1.5 hover:bg-paper-dark transition-colors disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="flex-1 overflow-auto space-y-6">
        {loading ? (
          <div className="p-8 text-center text-ink-soft">
            <Loader2 size={18} className="animate-spin inline mr-2" /> Loading orders...
          </div>
        ) : servedOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-border p-12 text-center">
            <DollarSign size={48} className="mx-auto text-ink-soft/40 mb-4" />
            <h2 className="text-lg font-bold text-ink mb-2">No pending payments</h2>
            <p className="text-ink-soft text-sm">Orders ready for payment will appear here once served.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            <h2 className="text-lg font-bold text-ink flex items-center gap-2">
              <span className="w-2 h-2 bg-saffron rounded-full inline-block" />
              Pending Payment ({servedOrders.length})
            </h2>
            {servedOrders.map((order) => (
              <div key={order.id} className="bg-white border border-border rounded-xl p-5 shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-mono text-xs font-bold text-ink bg-paper-dark px-2 py-1 rounded">
                        #{order.id.slice(0, 8)}
                      </span>
                      <span className="text-sm font-semibold text-ink-soft">
                        {order.table_name || (order.table_id ? `Table #${order.table_id.slice(0, 8)}` : 'Takeaway')}
                      </span>
                      <span className={`px-2 py-1 rounded-md text-xs font-bold flex items-center gap-1 ${STATUS_COLOR[order.status] || 'text-ink-soft bg-paper-dark'}`}>
                        <CheckCircle2 size={12} />
                        {order.status}
                      </span>
                    </div>
                    <div className="text-sm text-ink-soft">
                      {order.items.map((i) => `${i.quantity}× ${i.name_en || `#${i.menu_item_id.slice(0, 8)}`}`).join(', ')}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-2xl font-bold text-ink mb-2">
                      ₨ {Number(order.grand_total).toLocaleString()}
                    </div>
                    <div className="flex gap-2">
                      {PAYMENT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => handleComplete(order.id, opt.value)}
                          disabled={payingId === order.id}
                          className="min-h-10 px-4 rounded-lg bg-ink text-white text-xs font-bold flex items-center gap-1.5 hover:bg-ink/80 transition-colors disabled:opacity-50"
                        >
                          {payingId === order.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <opt.icon size={14} />
                          )}
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {recentOrders.length > 0 && (
          <div className="mt-8">
            <h3 className="text-sm font-bold text-ink-soft mb-3 uppercase tracking-wider">Recently Completed</h3>
            <div className="bg-white border border-border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-paper text-ink-soft">
                  <tr>
                    <th className="text-left p-3 font-semibold">Order</th>
                    <th className="text-left p-3 font-semibold">Table</th>
                    <th className="text-left p-3 font-semibold">Payment</th>
                    <th className="text-right p-3 font-semibold">Total</th>
                    <th className="text-right p-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentOrders.map((o) => (
                    <tr key={o.id} className="text-ink-soft">
                      <td className="p-3 font-mono text-xs font-bold text-ink">#{o.id.slice(0, 8)}</td>
                      <td className="p-3">{o.table_name || (o.table_id ? `#${o.table_id.slice(0, 8)}` : 'Takeaway')}</td>
                      <td className="p-3 capitalize">{o.payment_method || '-'}</td>
                      <td className="p-3 text-right font-bold text-ink">₨ {Number(o.grand_total).toLocaleString()}</td>
                      <td className="p-3 text-right">
                        <span className={`px-2 py-1 rounded-md text-xs font-bold ${STATUS_COLOR[o.status] || ''}`}>
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
