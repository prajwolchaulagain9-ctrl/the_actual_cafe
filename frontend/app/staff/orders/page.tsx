'use client';
import { useEffect, useState, useMemo } from 'react';
import { CheckCircle2, Loader2, RefreshCw, ClipboardList, Receipt, SendHorizontal, ThumbsUp } from 'lucide-react';
import { io } from 'socket.io-client';
import { listRecentOrders, updateOrderStatus, type OrderResponse, type OrderStatus } from '@/lib/services/orderService';
import { Toast, type ToastType, StatusBadge, type BadgeStatus } from '@/components/shared';

type FilterTab = 'all' | 'pending' | 'preparing' | 'ready' | 'completed';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'all',       label: 'All' },
  { key: 'pending',   label: 'Pending' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready',     label: 'Ready' },
  { key: 'completed', label: 'Completed' },
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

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
    socket.on('order:created', () => {
      loadOrders();
      setToast({ msg: 'New order received.', type: 'success' });
    });
    socket.on('order:ready', () => {
      loadOrders();
      setToast({ msg: 'Order ready to serve.', type: 'success' });
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  const handleStatusChange = async (orderId: string, status: OrderStatus, label: string) => {
    setMovingId(orderId);
    try {
      const updated = await updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setToast({ msg: `Order #${orderId.slice(0, 8)} — ${label}`, type: 'success' });
    } catch {
      setToast({ msg: 'Could not update order status.', type: 'error' });
    } finally {
      setMovingId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    if (activeTab === 'all') return orders;
    if (activeTab === 'pending') return orders.filter((o) => o.status === 'pending' || o.status === 'confirmed');
    if (activeTab === 'preparing') return orders.filter((o) => o.status === 'preparing');
    if (activeTab === 'ready') return orders.filter((o) => o.status === 'ready' || o.status === 'served');
    if (activeTab === 'completed') return orders.filter((o) => o.status === 'completed' || o.status === 'billed' || o.status === 'cancelled');
    return orders;
  }, [orders, activeTab]);

  const tabCount = (tab: FilterTab) => {
    if (tab === 'all') return orders.length;
    if (tab === 'pending') return orders.filter((o) => o.status === 'pending' || o.status === 'confirmed').length;
    if (tab === 'preparing') return orders.filter((o) => o.status === 'preparing').length;
    if (tab === 'ready') return orders.filter((o) => o.status === 'ready' || o.status === 'served').length;
    if (tab === 'completed') return orders.filter((o) => o.status === 'completed' || o.status === 'billed' || o.status === 'cancelled').length;
    return 0;
  };

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto pb-20 font-jakarta">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Recent Orders</h1>
          <p className="text-sm text-ink-soft mt-1">View and manage all incoming orders</p>
        </div>
        <button
          onClick={loadOrders}
          disabled={loading}
          className="h-10 px-4 border border-border text-ink rounded-xl font-semibold text-sm hover:bg-paper-dark transition-colors inline-flex items-center gap-2 disabled:opacity-50 self-start md:self-auto"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex bg-paper-dark rounded-xl p-1 gap-1 flex-wrap">
        {FILTER_TABS.map((tab) => {
          const count = tabCount(tab.key);
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={
                activeTab === tab.key
                  ? 'px-4 py-2 rounded-lg text-sm font-semibold bg-paper text-ink shadow-sm transition-all inline-flex items-center gap-1.5'
                  : 'px-4 py-2 rounded-lg text-sm font-semibold text-ink-soft hover:text-ink transition-colors inline-flex items-center gap-1.5'
              }
            >
              {tab.label}
              {count > 0 && (
                <span
                  className={`text-xs font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 ${
                    activeTab === tab.key
                      ? 'bg-saffron text-white'
                      : 'bg-border text-ink-soft'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Orders Table */}
      <div className="bg-paper border border-border rounded-2xl overflow-hidden shadow-card">
        <table className="w-full text-left min-w-[700px]">
          <thead className="bg-paper border-b border-border">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Order</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Table</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Time</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Items</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Total</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-ink-soft uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-3 text-sm text-ink">
                  <div className="flex items-center justify-center py-20 text-ink-soft">
                    <Loader2 size={24} className="animate-spin text-saffron mr-2" />
                    <span>Loading orders...</span>
                  </div>
                </td>
              </tr>
            ) : filteredOrders.length > 0 ? (
              filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-paper/50 transition-colors">
                  <td className="px-4 py-3 text-sm text-ink">
                    <span className="font-bold font-mono text-xs text-ink">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-ink">
                    <span className="text-ink-soft font-medium">
                      {order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 8)}` : 'Takeaway')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-ink whitespace-nowrap">
                    <span className="text-ink-soft font-medium">
                      {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-ink max-w-[200px]">
                    <span className="line-clamp-2">
                      {order.items.map((i) => `${i.quantity}× ${i.name_en || `Item #${i.menu_item_id.slice(0, 8)}`}`).join(', ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-ink whitespace-nowrap">
                    <span className="font-bold text-ink">₨ {Number(order.grand_total).toLocaleString()}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-ink">
                    <StatusBadge status={order.status as BadgeStatus} size="sm" />
                  </td>
                  <td className="px-4 py-3 text-sm text-ink">
                    {order.status === 'pending' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => handleStatusChange(order.id, 'confirmed', 'Confirmed')}
                          disabled={movingId === order.id}
                          className="h-10 px-4 bg-forest text-white rounded-xl font-semibold text-sm hover:bg-forest/90 transition-colors inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                        >
                          {movingId === order.id ? <Loader2 size={13} className="animate-spin" /> : <ThumbsUp size={13} />}
                          Confirm
                        </button>
                        <button
                          onClick={() => handleStatusChange(order.id, 'preparing', 'Sent to Kitchen')}
                          disabled={movingId === order.id}
                          className="h-10 px-4 bg-turmeric text-white rounded-xl font-semibold text-sm hover:bg-turmeric/90 transition-colors inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                        >
                          {movingId === order.id ? <Loader2 size={13} className="animate-spin" /> : <SendHorizontal size={13} />}
                          Send to Kitchen
                        </button>
                      </div>
                    )}
                    {order.status === 'confirmed' && (
                      <button
                        onClick={() => handleStatusChange(order.id, 'preparing', 'Sent to Kitchen')}
                        disabled={movingId === order.id}
                        className="h-10 px-4 bg-turmeric text-white rounded-xl font-semibold text-sm hover:bg-turmeric/90 transition-colors inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                      >
                        {movingId === order.id ? <Loader2 size={13} className="animate-spin" /> : <SendHorizontal size={13} />}
                        Send to Kitchen
                      </button>
                    )}
                    {order.status === 'ready' && (
                      <button
                        onClick={() => handleStatusChange(order.id, 'served', 'Marked Served')}
                        disabled={movingId === order.id}
                        className="h-10 px-4 bg-saffron text-white rounded-xl font-semibold text-sm hover:bg-saffron/90 transition-colors inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                      >
                        {movingId === order.id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                        Mark Served
                      </button>
                    )}
                    {order.status === 'served' && (
                      <button
                        onClick={() => handleStatusChange(order.id, 'billed', 'Marked Billed')}
                        disabled={movingId === order.id}
                        className="h-10 px-4 bg-turmeric text-white rounded-xl font-semibold text-sm hover:bg-turmeric/90 transition-colors inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                      >
                        {movingId === order.id ? <Loader2 size={13} className="animate-spin" /> : <Receipt size={13} />}
                        Mark Billed
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="px-4 py-3 text-sm text-ink">
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-paper-dark flex items-center justify-center mb-4">
                      <ClipboardList size={26} className="text-ink-soft" />
                    </div>
                    <p className="font-semibold text-ink">No orders found</p>
                    <p className="text-sm text-ink-soft mt-1">
                      {activeTab === 'all'
                        ? 'No orders have been recorded yet.'
                        : `No ${activeTab} orders at the moment.`}
                    </p>
                  </div>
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
