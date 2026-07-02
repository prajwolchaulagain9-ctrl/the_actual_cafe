'use client';
import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  CheckCircle2, ClipboardList, Loader2, Minus, Plus, RefreshCw, SendHorizontal, Trash2,
} from 'lucide-react';
import {
  listRecentOrders, updateOrderStatus, removeOrderItem, updateOrderItemQty,
  type OrderResponse, type OrderStatus,
} from '@/lib/services/orderService';
import { Toast, type ToastType, StatusBadge, type BadgeStatus } from '@/components/shared';

type FilterTab = 'all' | 'pending' | 'preparing' | 'ready' | 'done';

const TABS: { key: FilterTab; label: string }[] = [
  { key: 'all',       label: 'All' },
  { key: 'pending',   label: 'Pending' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready',     label: 'Ready' },
  { key: 'done',      label: 'Done' },
];

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function OrdersPage() {
  const [orders, setOrders]   = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [toast, setToast]     = useState<{ msg: string; type: ToastType } | null>(null);
  const [tab, setTab]         = useState<FilterTab>('all');

  const loadOrders = useCallback(() => {
    setLoading(true);
    listRecentOrders({ limit: 60 })
      .then(setOrders)
      .catch(() => setToast({ msg: 'Failed to load orders.', type: 'error' }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  useEffect(() => {
    const onOrderEvent = () => {
      loadOrders();
      setToast({ msg: 'Order list updated.', type: 'success' });
    };
    window.addEventListener('staff-order-event', onOrderEvent);
    window.addEventListener('staff-notification', onOrderEvent);
    return () => {
      window.removeEventListener('staff-order-event', onOrderEvent);
      window.removeEventListener('staff-notification', onOrderEvent);
    };
  }, [loadOrders]);

  const changeStatus = async (id: string, status: OrderStatus, label: string) => {
    setMovingId(id);
    try {
      const updated = await updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
      setToast({ msg: label, type: 'success' });
    } catch {
      setToast({ msg: 'Could not update status.', type: 'error' });
    } finally { setMovingId(null); }
  };

  const changeItemQty = async (orderId: string, itemId: string, qty: number) => {
    setEditingItemId(itemId);
    try {
      const updated = await updateOrderItemQty(orderId, itemId, qty);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch {
      setToast({ msg: 'Could not update quantity.', type: 'error' });
    } finally { setEditingItemId(null); }
  };

  const deleteItem = async (orderId: string, itemId: string) => {
    setEditingItemId(itemId);
    try {
      const updated = await removeOrderItem(orderId, itemId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setToast({ msg: 'Item removed.', type: 'success' });
    } catch {
      setToast({ msg: 'Could not remove item.', type: 'error' });
    } finally { setEditingItemId(null); }
  };

  const filtered = useMemo(() => {
    if (tab === 'pending')   return orders.filter((o) => ['pending', 'confirmed'].includes(o.status));
    if (tab === 'preparing') return orders.filter((o) => o.status === 'preparing');
    if (tab === 'ready')     return orders.filter((o) => ['ready', 'served'].includes(o.status));
    if (tab === 'done')      return orders.filter((o) => ['billed', 'completed', 'cancelled'].includes(o.status));
    return orders;
  }, [orders, tab]);

  const count = (key: FilterTab) => {
    if (key === 'all')       return orders.length;
    if (key === 'pending')   return orders.filter((o) => ['pending', 'confirmed'].includes(o.status)).length;
    if (key === 'preparing') return orders.filter((o) => o.status === 'preparing').length;
    if (key === 'ready')     return orders.filter((o) => ['ready', 'served'].includes(o.status)).length;
    if (key === 'done')      return orders.filter((o) => ['billed', 'completed', 'cancelled'].includes(o.status)).length;
    return 0;
  };

  const EmptyState = () => (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <div className="w-12 h-12 bg-paper-dark rounded-2xl flex items-center justify-center">
        <ClipboardList size={22} className="text-ink-soft" />
      </div>
      <p className="text-ink-soft text-sm">No {tab === 'all' ? '' : tab} orders</p>
    </div>
  );

  return (
    <div className="p-4 md:p-8 flex flex-col gap-4 max-w-7xl mx-auto pb-24 font-jakarta">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Orders</h1>
          <p className="text-sm text-ink-soft mt-0.5">Review, send to kitchen, and mark orders served</p>
        </div>
        <button onClick={loadOrders} disabled={loading}
          className="h-10 px-3 border border-border text-ink rounded-xl text-sm font-semibold hover:bg-paper-dark flex items-center gap-2 disabled:opacity-50 shrink-0">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {/* Tabs — scrollable on mobile */}
      <div className="flex gap-1 bg-paper-dark rounded-xl p-1 overflow-x-auto">
        {TABS.map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap flex-1 justify-center ${
              tab === key ? 'bg-paper text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
            }`}>
            {label}
            {count(key) > 0 && (
              <span className={`text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center ${
                tab === key ? 'bg-saffron text-white' : 'bg-border text-ink-soft'
              }`}>{count(key)}</span>
            )}
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={22} className="animate-spin text-saffron" />
        </div>
      )}

      {/* Mobile: card list */}
      {!loading && (
        <div className="md:hidden flex flex-col gap-3">
          {filtered.length === 0 ? (
            <EmptyState />
          ) : filtered.map((order) => {
            const isEditable = ['pending', 'confirmed'].includes(order.status);
            return (
              <div key={order.id} className="bg-paper border border-border rounded-2xl overflow-hidden shadow-card">
                {/* Card header */}
                <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-ink shrink-0">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="text-sm font-semibold text-ink truncate">
                      {order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 6)}` : 'Takeaway')}
                    </span>
                    <span className="text-xs text-ink-soft shrink-0">{formatTime(order.created_at)}</span>
                  </div>
                  <StatusBadge status={order.status as BadgeStatus} size="sm" />
                </div>

                {/* Items */}
                <div className="px-4 py-3 flex flex-col gap-2">
                  {isEditable ? (
                    order.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <span className="text-xs text-ink flex-1 truncate">{item.name_en ?? '?'}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => changeItemQty(order.id, item.id, item.quantity - 1)}
                            disabled={editingItemId === item.id || item.quantity <= 1}
                            className="w-7 h-7 rounded-lg flex items-center justify-center bg-paper-dark hover:bg-border disabled:opacity-40 transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus size={11} />
                          </button>
                          <span className="w-6 text-center text-xs font-bold text-ink">
                            {editingItemId === item.id ? <Loader2 size={10} className="animate-spin mx-auto" /> : item.quantity}
                          </span>
                          <button
                            onClick={() => changeItemQty(order.id, item.id, item.quantity + 1)}
                            disabled={editingItemId === item.id}
                            className="w-7 h-7 rounded-lg flex items-center justify-center bg-paper-dark hover:bg-border disabled:opacity-40 transition-colors"
                            aria-label="Increase quantity"
                          >
                            <Plus size={11} />
                          </button>
                          <button
                            onClick={() => deleteItem(order.id, item.id)}
                            disabled={editingItemId === item.id}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-crimson hover:bg-crimson-light disabled:opacity-40 transition-colors"
                            aria-label="Remove item"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-ink-soft line-clamp-2">
                      {order.items.map((i) => `${i.quantity}× ${i.name_en ?? '?'}`).join(', ')}
                    </p>
                  )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-ink">
                    Rs {Number(order.grand_total).toLocaleString()}
                  </span>
                  <div className="flex gap-2">
                    {order.status === 'pending' && (
                      <button
                        onClick={() => changeStatus(order.id, 'confirmed', `#${order.id.slice(0, 8)} sent to kitchen`)}
                        disabled={movingId === order.id}
                        className="h-9 px-3 bg-saffron text-white rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
                        {movingId === order.id ? <Loader2 size={12} className="animate-spin" /> : <SendHorizontal size={12} />}
                        Send
                      </button>
                    )}
                    {order.status === 'ready' && (
                      <button
                        onClick={() => changeStatus(order.id, 'served', `#${order.id.slice(0, 8)} marked served`)}
                        disabled={movingId === order.id}
                        className="h-9 px-3 bg-forest text-white rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
                        {movingId === order.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                        Served
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Desktop: table */}
      {!loading && (
        <div className="hidden md:block bg-paper border border-border rounded-2xl overflow-x-auto shadow-card">
          <table className="w-full text-left min-w-[640px]">
            <thead className="border-b border-border">
              <tr>
                {['Order', 'Table', 'Time', 'Items', 'Total', 'Status', 'Action'].map((h) => (
                  <th key={h} className="px-4 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="py-16 text-center"><EmptyState /></td></tr>
              ) : filtered.map((order) => (
                <tr key={order.id} className="hover:bg-paper-dark/40 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-ink">
                    #{order.id.slice(0, 8).toUpperCase()}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-ink">
                    {order.table_name || (order.table_id ? `Table ${order.table_id.slice(0, 6)}` : 'Takeaway')}
                  </td>
                  <td className="px-4 py-3 text-sm text-ink-soft whitespace-nowrap">
                    {formatTime(order.created_at)}
                  </td>
                  <td className="px-4 py-3 text-sm text-ink-soft max-w-[220px]">
                    {['pending', 'confirmed'].includes(order.status) ? (
                      <div className="flex flex-col gap-1.5">
                        {order.items.map((item) => (
                          <div key={item.id} className="flex items-center gap-1.5">
                            <span className="truncate flex-1 text-xs">{item.name_en ?? '?'}</span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button onClick={() => changeItemQty(order.id, item.id, item.quantity - 1)}
                                disabled={editingItemId === item.id || item.quantity <= 1}
                                className="w-6 h-6 rounded flex items-center justify-center bg-paper-dark hover:bg-border disabled:opacity-40">
                                <Minus size={10} />
                              </button>
                              <span className="w-5 text-center text-xs font-bold text-ink">
                                {editingItemId === item.id ? <Loader2 size={10} className="animate-spin mx-auto" /> : item.quantity}
                              </span>
                              <button onClick={() => changeItemQty(order.id, item.id, item.quantity + 1)}
                                disabled={editingItemId === item.id}
                                className="w-6 h-6 rounded flex items-center justify-center bg-paper-dark hover:bg-border disabled:opacity-40">
                                <Plus size={10} />
                              </button>
                              <button onClick={() => deleteItem(order.id, item.id)}
                                disabled={editingItemId === item.id}
                                className="w-6 h-6 rounded flex items-center justify-center text-crimson hover:bg-crimson-light disabled:opacity-40">
                                <Trash2 size={10} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="line-clamp-2">
                        {order.items.map((i) => `${i.quantity}× ${i.name_en ?? '?'}`).join(', ')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm font-bold text-ink whitespace-nowrap">
                    Rs {Number(order.grand_total).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={order.status as BadgeStatus} size="sm" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 flex-wrap">
                      {order.status === 'pending' && (
                        <button onClick={() => changeStatus(order.id, 'confirmed', `#${order.id.slice(0,8)} sent to kitchen`)}
                          disabled={movingId === order.id}
                          className="h-9 px-3 bg-saffron text-white rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap">
                          {movingId === order.id ? <Loader2 size={12} className="animate-spin" /> : <SendHorizontal size={12} />}
                          Send to Kitchen
                        </button>
                      )}
                      {order.status === 'ready' && (
                        <button onClick={() => changeStatus(order.id, 'served', `#${order.id.slice(0,8)} marked served`)}
                          disabled={movingId === order.id}
                          className="h-9 px-3 bg-forest text-white rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap">
                          {movingId === order.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                          Mark Served
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
