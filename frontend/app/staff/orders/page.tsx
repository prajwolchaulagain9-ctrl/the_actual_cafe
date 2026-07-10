'use client';
import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  CheckCircle2, ClipboardList, Loader2, Minus, Plus, RefreshCw,
  SendHorizontal, Trash2, MapPin, Clock, Bell,
} from 'lucide-react';
import {
  listRecentOrders, updateOrderStatus, removeOrderItem, updateOrderItemQty, updateOrderItemStatus,
  type OrderResponse, type OrderStatus, type OrderItemStatus,
} from '@/lib/services/orderService';
import { Toast, type ToastType, StatusBadge, type BadgeStatus } from '@/components/shared';

type FilterTab = 'all' | 'pending' | 'preparing' | 'ready' | 'done';

const TABS: { key: FilterTab; label: string; color?: string }[] = [
  { key: 'all',       label: 'All' },
  { key: 'pending',   label: 'Pending',   color: 'bg-amber-500' },
  { key: 'preparing', label: 'Preparing', color: 'bg-orange-500' },
  { key: 'ready',     label: 'Ready',     color: 'bg-forest' },
  { key: 'done',      label: 'Done' },
];

// Urgency color for time display
function urgencyColor(isoDate: string) {
  const mins = (Date.now() - Date.parse(isoDate)) / 60_000;
  if (mins > 15) return 'text-crimson';
  if (mins > 7)  return 'text-amber-500';
  return 'text-ink-soft';
}

function timeAgo(iso: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Left border color by order status
const STATUS_BORDER: Record<string, string> = {
  pending:   'border-l-amber-400',
  confirmed: 'border-l-orange-400',
  preparing: 'border-l-saffron',
  ready:     'border-l-forest',
  served:    'border-l-blue-400',
  billed:    'border-l-purple-400',
  completed: 'border-l-ink-soft/30',
  cancelled: 'border-l-crimson/40',
};

export default function OrdersPage() {
  const [orders, setOrders]           = useState<OrderResponse[]>([]);
  const [loading, setLoading]         = useState(true);
  const [movingId, setMovingId]       = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [toast, setToast]             = useState<{ msg: string; type: ToastType } | null>(null);
  const [tab, setTab]                 = useState<FilterTab>('all');
  const [assignedFlash, setAssignedFlash] = useState<string | null>(null);

  const notify = (msg: string, type: ToastType = 'success') => setToast({ msg, type });

  const loadOrders = useCallback(() => {
    setLoading(true);
    listRecentOrders({ limit: 60 })
      .then(setOrders)
      .catch(() => notify('Failed to load orders.', 'error'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  // Real-time order events (from WebSocket relay via custom events)
  useEffect(() => {
    const onOrderCreated = () => { loadOrders(); notify('New order received!'); };
    const onAssigned = (e: Event) => {
      const detail = (e as CustomEvent).detail as { order_id?: string; message?: string } | undefined;
      loadOrders();
      if (detail?.order_id) {
        setAssignedFlash(detail.order_id);
        setTimeout(() => setAssignedFlash(null), 5000);
      }
      notify(detail?.message || 'Order assigned to you!');
    };
    const onAny = () => { loadOrders(); notify('Order list updated.'); };

    window.addEventListener('staff-order-event', onOrderCreated);
    window.addEventListener('order-assigned', onAssigned as EventListener);
    window.addEventListener('staff-notification', onAny);
    return () => {
      window.removeEventListener('staff-order-event', onOrderCreated);
      window.removeEventListener('order-assigned', onAssigned as EventListener);
      window.removeEventListener('staff-notification', onAny);
    };
  }, [loadOrders]);

  const changeStatus = async (id: string, status: OrderStatus, label: string) => {
    setMovingId(id);
    try {
      const updated = await updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
      notify(label);
    } catch {
      notify('Could not update status.', 'error');
    } finally { setMovingId(null); }
  };

  const changeItemQty = async (orderId: string, itemId: string, qty: number) => {
    setEditingItemId(itemId);
    try {
      const updated = await updateOrderItemQty(orderId, itemId, qty);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch {
      notify('Could not update quantity.', 'error');
    } finally { setEditingItemId(null); }
  };

  const toggleItemServed = async (orderId: string, itemId: string, currentStatus: string) => {
    setEditingItemId(itemId);
    const nextStatus = currentStatus === 'served' ? 'ready' : 'served';
    try {
      const updated = await updateOrderItemStatus(orderId, itemId, nextStatus as OrderItemStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      notify(`Item marked ${nextStatus}`);
    } catch {
      notify('Could not update item status.', 'error');
    } finally { setEditingItemId(null); }
  };

  const deleteItem = async (orderId: string, itemId: string) => {
    setEditingItemId(itemId);
    try {
      const updated = await removeOrderItem(orderId, itemId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      notify('Item removed.');
    } catch {
      notify('Could not remove item.', 'error');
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
    if (key === 'pending')   return orders.filter((o) => ['pending', 'confirmed'].includes(o.status)).length;
    if (key === 'preparing') return orders.filter((o) => o.status === 'preparing').length;
    if (key === 'ready')     return orders.filter((o) => ['ready', 'served'].includes(o.status)).length;
    if (key === 'done')      return orders.filter((o) => ['billed', 'completed', 'cancelled'].includes(o.status)).length;
    return orders.length;
  };

  const pendingCount = orders.filter((o) => ['pending', 'confirmed'].includes(o.status)).length;

  return (
    <div className="p-4 md:p-8 flex flex-col gap-4 max-w-7xl mx-auto pb-24 font-jakarta">

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces flex items-center gap-2">
            Orders
            {pendingCount > 0 && (
              <span className="text-xs font-bold bg-amber-500 text-white rounded-full px-2 py-0.5 animate-pulse">
                {pendingCount} pending
              </span>
            )}
          </h1>
          <p className="text-sm text-ink-soft mt-0.5">Review, send to kitchen, and mark orders served</p>
        </div>
        <button
          onClick={loadOrders}
          disabled={loading}
          className="h-10 px-3 border border-border text-ink rounded-xl text-sm font-semibold hover:bg-paper-dark flex items-center gap-2 disabled:opacity-50 shrink-0"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-paper-dark rounded-xl p-1 overflow-x-auto">
        {TABS.map(({ key, label, color }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap flex-1 justify-center ${
              tab === key ? 'bg-paper text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {label}
            {count(key) > 0 && (
              <span className={`text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center ${
                tab === key && color ? `${color} text-white` : tab === key ? 'bg-saffron text-white' : 'bg-border text-ink-soft'
              }`}>
                {count(key)}
              </span>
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

      {/* Card Grid — same on mobile and desktop */}
      {!loading && (
        <>
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="w-12 h-12 bg-paper-dark rounded-2xl flex items-center justify-center">
                <ClipboardList size={22} className="text-ink-soft" />
              </div>
              <p className="text-ink-soft text-sm">No {tab === 'all' ? '' : tab} orders</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((order) => {
                const isEditable = ['pending', 'confirmed'].includes(order.status);
                const isAssigned = assignedFlash === order.id;
                const border = STATUS_BORDER[order.status] || 'border-l-border';

                return (
                  <div
                    key={order.id}
                    className={`bg-paper border border-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all border-l-4 ${border} ${
                      isAssigned ? 'ring-2 ring-amber-400/60' : ''
                    }`}
                  >
                    {/* Card header */}
                    <div className="px-4 pt-3 pb-2.5 flex items-center justify-between gap-2 border-b border-border">
                      <div className="flex items-center gap-2 min-w-0">
                        {isAssigned && <Bell size={14} className="text-amber-500 animate-bounce shrink-0" />}
                        <span className="font-mono text-xs font-bold text-ink shrink-0">
                          #{order.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-ink-soft shrink-0">
                          <MapPin size={11} />
                          {order.table_name || (order.table_id ? `T-${order.table_id.slice(0, 4)}` : 'Takeaway')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`flex items-center gap-1 text-xs font-semibold ${urgencyColor(order.created_at)}`}>
                          <Clock size={11} />{timeAgo(order.created_at)}
                        </span>
                        <StatusBadge status={order.status as BadgeStatus} size="sm" />
                      </div>
                    </div>

                    {/* Items */}
                    <div className="px-4 py-3 flex flex-col gap-2">
                      {isEditable ? (
                        order.items.map((item) => (
                          <div key={item.id} className="flex items-center gap-2">
                            <span className="text-sm text-ink flex-1 truncate font-medium">{item.name_en ?? '?'}</span>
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
                        <div className="space-y-1">
                          {order.items.map((i) => {
                            const isServed = i.status === 'served';
                            return (
                              <button
                                key={i.id}
                                onClick={() => toggleItemServed(order.id, i.id, i.status)}
                                disabled={editingItemId === i.id || order.status === 'billed' || order.status === 'completed' || order.status === 'cancelled'}
                                className={`w-full flex items-center justify-between text-left p-1.5 rounded-lg transition-colors border ${
                                  isServed ? 'bg-forest/5 border-forest/20 text-forest' : 'bg-paper border-transparent hover:bg-paper-dark text-ink-soft'
                                }`}
                              >
                                <span className={`text-sm ${isServed ? 'line-through opacity-80' : 'font-medium'}`}>
                                  {i.quantity}× {i.name_en ?? '?'}
                                </span>
                                {editingItemId === i.id ? (
                                  <Loader2 size={14} className="animate-spin text-ink-soft" />
                                ) : isServed ? (
                                  <CheckCircle2 size={16} className="text-forest shrink-0" />
                                ) : (
                                  <div className="w-4 h-4 rounded-full border border-border bg-paper-dark shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Footer */}
                    <div className="px-4 py-3 border-t border-border bg-paper-dark/30 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-sm font-bold text-ink">
                          Rs {Number(order.grand_total).toLocaleString()}
                        </span>
                        <span className="text-xs text-ink-soft ml-2">{formatTime(order.created_at)}</span>
                      </div>
                      <div className="flex gap-2">
                        {order.status === 'pending' && (
                          <button
                            onClick={() => changeStatus(order.id, 'confirmed', `#${order.id.slice(0, 8)} sent to kitchen`)}
                            disabled={movingId === order.id}
                            className="h-9 px-3 bg-saffron text-white rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 hover:bg-saffron/90 transition-colors"
                          >
                            {movingId === order.id ? <Loader2 size={12} className="animate-spin" /> : <SendHorizontal size={12} />}
                            Send
                          </button>
                        )}
                        {order.status === 'ready' && (
                          <button
                            onClick={() => changeStatus(order.id, 'served', `#${order.id.slice(0, 8)} marked served`)}
                            disabled={movingId === order.id}
                            className="h-9 px-3 bg-forest text-white rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 hover:bg-forest/90 transition-colors"
                          >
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
        </>
      )}

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
