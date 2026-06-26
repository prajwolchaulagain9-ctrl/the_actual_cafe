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
    <div className="font-jakarta p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto pb-20">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces flex items-center gap-2">
            <DollarSign size={24} className="text-saffron" />
            Cashier
          </h1>
          <p className="text-sm text-ink-soft mt-1">Process payments and manage orders awaiting billing.</p>
        </div>
        <button
          onClick={loadOrders}
          disabled={loading}
          className="h-10 px-4 border border-border text-ink rounded-xl font-semibold text-sm hover:bg-paper-dark transition-colors inline-flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Pending Payments Section */}
      <div className="flex flex-col gap-4">
        {/* Section label */}
        {!loading && servedOrders.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-saffron rounded-full inline-block" />
            <h2 className="text-base font-bold text-ink">
              Pending Payment
            </h2>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-saffron/10 text-saffron">
              {servedOrders.length}
            </span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-ink-soft">
            <Loader2 size={24} className="animate-spin text-saffron mr-2" />
            <span>Loading orders...</span>
          </div>
        ) : servedOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center bg-white border border-border rounded-2xl shadow-card">
            <div className="w-14 h-14 rounded-2xl bg-paper-dark flex items-center justify-center mb-4">
              <DollarSign size={26} className="text-ink-soft" />
            </div>
            <p className="font-semibold text-ink">No pending payments</p>
            <p className="text-sm text-ink-soft mt-1">Orders ready for payment will appear here once served.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {servedOrders.map((order) => (
              <div key={order.id} className="bg-white border border-border rounded-2xl shadow-card p-5">
                <div className="flex flex-col md:flex-row md:items-center gap-5">
                  {/* Order info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-ink bg-paper-dark px-2.5 py-1 rounded-lg">
                        #{order.id.slice(0, 8)}
                      </span>
                      <span className="text-sm font-semibold text-ink-soft">
                        {order.table_name || (order.table_id ? `Table #${order.table_id.slice(0, 8)}` : 'Takeaway')}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_COLOR[order.status] || 'text-ink-soft bg-paper-dark'}`}>
                        <CheckCircle2 size={11} />
                        {order.status}
                      </span>
                    </div>
                    <p className="text-sm text-ink-soft leading-relaxed">
                      {order.items.map((i) => `${i.quantity}× ${i.name_en || `#${i.menu_item_id.slice(0, 8)}`}`).join(', ')}
                    </p>
                  </div>

                  {/* Total + payment actions */}
                  <div className="shrink-0 flex flex-col items-start md:items-end gap-3">
                    <div className="text-2xl font-bold text-ink font-fraunces">
                      ₨ {Number(order.grand_total).toLocaleString()}
                    </div>

                    {/* Payment method selector - tab style */}
                    <div className="inline-flex bg-paper-dark rounded-xl p-1 gap-1">
                      {PAYMENT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => handleComplete(order.id, opt.value)}
                          disabled={payingId === order.id}
                          className="px-3 py-2 rounded-lg text-sm font-semibold bg-saffron text-white shadow-sm transition-all hover:bg-saffron/90 inline-flex items-center gap-1.5 disabled:opacity-50"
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
      </div>

      {/* Recently Completed Table */}
      {recentOrders.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold text-ink-soft uppercase tracking-wider">Recently Completed</p>
          <div className="bg-white border border-border rounded-2xl overflow-hidden shadow-card">
            <table className="w-full">
              <thead>
                <tr className="bg-paper border-b border-border">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Order</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Table</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Payment</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-ink-soft uppercase tracking-wider">Total</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-ink-soft uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-paper/50 transition-colors">
                    <td className="px-4 py-3 text-sm text-ink font-mono font-bold">#{o.id.slice(0, 8)}</td>
                    <td className="px-4 py-3 text-sm text-ink">
                      {o.table_name || (o.table_id ? `#${o.table_id.slice(0, 8)}` : 'Takeaway')}
                    </td>
                    <td className="px-4 py-3 text-sm text-ink capitalize">{o.payment_method || '-'}</td>
                    <td className="px-4 py-3 text-sm text-ink text-right font-bold">
                      ₨ {Number(o.grand_total).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_COLOR[o.status] || 'text-ink-soft bg-paper-dark'}`}>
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

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
