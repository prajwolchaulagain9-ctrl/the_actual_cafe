'use client';
import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  Banknote, Building2, CheckCircle2, ClipboardList, Loader2,
  Printer, RefreshCw, SendHorizontal, Smartphone, ThumbsUp, X,
} from 'lucide-react';
import { io } from 'socket.io-client';
import {
  listRecentOrders, updateOrderStatus, payOrder,
  type OrderResponse, type OrderStatus, type PaymentMethod,
} from '@/lib/services/orderService';
import { getCafeProfile } from '@/lib/services/cafeService';
import { Toast, type ToastType, StatusBadge, type BadgeStatus } from '@/components/shared';

type FilterTab = 'active' | 'billing' | 'done';

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; icon: React.ElementType }[] = [
  { value: 'cash',  label: 'Cash',  icon: Banknote },
  { value: 'esewa', label: 'eSewa', icon: Smartphone },
  { value: 'bank',  label: 'Bank',  icon: Building2 },
];

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/* ── Bill print helper ───────────────────────────────────────────────────── */
function printBill(order: OrderResponse, cafeName: string) {
  const items = order.items
    .map(
      (i) =>
        `<tr>
          <td style="padding:2px 4px">${i.name_en ?? '—'}</td>
          <td style="padding:2px 4px;text-align:center">${i.quantity}</td>
          <td style="padding:2px 4px;text-align:right">Rs ${Number(i.unit_price).toLocaleString()}</td>
          <td style="padding:2px 4px;text-align:right">Rs ${Number(i.subtotal).toLocaleString()}</td>
        </tr>`,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Bill #${order.id.slice(0, 8).toUpperCase()}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Courier New', monospace; font-size: 12px; width: 80mm; margin: 0 auto; padding: 8px; color: #111; }
    .center { text-align: center; }
    .cafe-name { font-size: 18px; font-weight: bold; margin-bottom: 2px; }
    .divider { border: none; border-top: 1px dashed #555; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    th { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; padding: 2px 4px; text-align: left; border-bottom: 1px solid #999; }
    th:nth-child(2) { text-align: center; }
    th:nth-child(3), th:nth-child(4) { text-align: right; }
    .total-row td { font-weight: bold; font-size: 14px; padding-top: 4px; border-top: 1px solid #555; }
    .footer { margin-top: 10px; font-size: 11px; }
    @media print { @page { margin: 0; } }
  </style>
</head>
<body>
  <div class="center">
    <p class="cafe-name">${cafeName}</p>
    <p>${new Date().toLocaleDateString('en-NP', { day:'2-digit', month:'short', year:'numeric' })} &nbsp; ${formatTime(new Date().toISOString())}</p>
  </div>
  <hr class="divider"/>
  <p><strong>Bill #:</strong> ${order.id.slice(0, 8).toUpperCase()}</p>
  ${order.table_name ? `<p><strong>Table:</strong> ${order.table_name}</p>` : '<p><strong>Order:</strong> Takeaway</p>'}
  ${order.payment_method ? `<p><strong>Payment:</strong> ${order.payment_method.toUpperCase()}</p>` : ''}
  <hr class="divider"/>
  <table>
    <thead>
      <tr>
        <th>Item</th><th>Qty</th><th>Rate</th><th>Amt</th>
      </tr>
    </thead>
    <tbody>${items}</tbody>
    <tfoot>
      <tr class="total-row">
        <td colspan="3">TOTAL</td>
        <td style="text-align:right">Rs ${Number(order.grand_total).toLocaleString()}</td>
      </tr>
    </tfoot>
  </table>
  <hr class="divider"/>
  <div class="center footer">
    <p>Thank you for visiting!</p>
    <p style="margin-top:4px;font-size:10px">Powered by SwadSync</p>
  </div>
  <script>window.onload = function(){ window.print(); window.onafterprint = function(){ window.close(); }; }</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=400,height=600');
  if (!win) return;
  win.document.write(html);
  win.document.close();
}

/* ── Main component ──────────────────────────────────────────────────────── */
export default function OrdersPage() {
  const [orders, setOrders]     = useState<OrderResponse[]>([]);
  const [cafeName, setCafeName] = useState('Our Cafe');
  const [loading, setLoading]   = useState(true);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [toast, setToast]       = useState<{ msg: string; type: ToastType } | null>(null);
  const [tab, setTab]           = useState<FilterTab>('active');
  const [detailOrder, setDetailOrder] = useState<OrderResponse | null>(null);
  const socketRef = useRef<ReturnType<typeof io> | null>(null);

  const loadOrders = useCallback(() => {
    setLoading(true);
    listRecentOrders({ limit: 80 })
      .then(setOrders)
      .catch(() => setToast({ msg: 'Failed to load orders.', type: 'error' }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOrders();
    getCafeProfile().then((p) => setCafeName(p.name)).catch(() => undefined);
  }, [loadOrders]);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:8000';
    const s = io(url, { path: '/socket.io', transports: ['websocket'], withCredentials: true, reconnectionAttempts: 5 });
    s.on('order:created', () => { loadOrders(); setToast({ msg: 'New order received!', type: 'success' }); });
    s.on('order:ready',   () => { loadOrders(); setToast({ msg: 'Order ready to serve.',  type: 'success' }); });
    socketRef.current = s;
    return () => { s.disconnect(); };
  }, [loadOrders]);

  const changeStatus = async (id: string, status: OrderStatus, label: string) => {
    setMovingId(id);
    try {
      const updated = await updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
      if (detailOrder?.id === id) setDetailOrder(updated);
      setToast({ msg: label, type: 'success' });
    } catch {
      setToast({ msg: 'Could not update status.', type: 'error' });
    } finally { setMovingId(null); }
  };

  const pay = async (id: string, method: PaymentMethod) => {
    setPayingId(id);
    try {
      const updated = await payOrder(id, method);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
      if (detailOrder?.id === id) setDetailOrder(updated);
      setToast({ msg: `Paid via ${method}`, type: 'success' });
      printBill(updated, cafeName);
    } catch {
      setToast({ msg: 'Payment failed.', type: 'error' });
    } finally { setPayingId(null); }
  };

  const filtered = useMemo(() => {
    if (tab === 'active')  return orders.filter((o) => ['pending','confirmed','preparing','ready'].includes(o.status));
    if (tab === 'billing') return orders.filter((o) => o.status === 'served');
    return orders.filter((o) => ['billed','completed','cancelled'].includes(o.status)).slice(0, 30);
  }, [orders, tab]);

  const counts = useMemo(() => ({
    active:  orders.filter((o) => ['pending','confirmed','preparing','ready'].includes(o.status)).length,
    billing: orders.filter((o) => o.status === 'served').length,
    done:    orders.filter((o) => ['billed','completed','cancelled'].includes(o.status)).length,
  }), [orders]);

  const TABS: { key: FilterTab; label: string }[] = [
    { key: 'active',  label: 'Active' },
    { key: 'billing', label: 'Billing' },
    { key: 'done',    label: 'Done' },
  ];

  /* ── Action buttons ── */
  function ActionCell({ order }: { order: OrderResponse }) {
    const busy = movingId === order.id || payingId === order.id;
    return (
      <div className="flex flex-wrap gap-2">
        {order.status === 'pending' && (
          <button onClick={() => changeStatus(order.id, 'confirmed', 'Sent to kitchen')} disabled={busy}
            className="h-9 px-3 bg-saffron text-white rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
            {busy ? <Loader2 size={12} className="animate-spin"/> : <SendHorizontal size={12}/>} Send to Kitchen
          </button>
        )}
        {order.status === 'confirmed' && (
          <button onClick={() => changeStatus(order.id, 'confirmed', 'Confirmed')} disabled={busy}
            className="h-9 px-3 bg-forest text-white rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
            {busy ? <Loader2 size={12} className="animate-spin"/> : <ThumbsUp size={12}/>} Confirm
          </button>
        )}
        {order.status === 'ready' && (
          <button onClick={() => changeStatus(order.id, 'served', 'Marked served')} disabled={busy}
            className="h-9 px-3 bg-forest text-white rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
            {busy ? <Loader2 size={12} className="animate-spin"/> : <CheckCircle2 size={12}/>} Mark Served
          </button>
        )}
        {order.status === 'served' && (
          <div className="flex flex-wrap gap-1.5 items-center">
            {PAYMENT_OPTIONS.map((opt) => (
              <button key={opt.value} onClick={() => pay(order.id, opt.value)} disabled={!!payingId}
                className="h-9 px-3 bg-saffron text-white rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
                {payingId === order.id ? <Loader2 size={12} className="animate-spin"/> : <opt.icon size={12}/>}
                {opt.label}
              </button>
            ))}
          </div>
        )}
        {['billed','completed'].includes(order.status) && (
          <button onClick={() => printBill(order, cafeName)}
            className="h-9 px-3 border border-border text-ink rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-paper-dark">
            <Printer size={12}/> Print Bill
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-5 max-w-7xl mx-auto pb-24 font-jakarta">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Orders</h1>
          <p className="text-sm text-ink-soft mt-0.5">Manage orders, serve tables, and process payments</p>
        </div>
        <button onClick={loadOrders} disabled={loading}
          className="h-10 px-4 border border-border text-ink rounded-xl text-sm font-semibold hover:bg-paper-dark flex items-center gap-2 disabled:opacity-50">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''}/> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-paper-dark rounded-xl p-1 w-fit">
        {TABS.map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 ${
              tab === key ? 'bg-paper text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
            }`}>
            {label}
            {counts[key] > 0 && (
              <span className={`text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center ${
                tab === key ? 'bg-saffron text-white' : 'bg-border text-ink-soft'
              }`}>{counts[key]}</span>
            )}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-paper border border-border rounded-2xl overflow-x-auto shadow-card">
        <table className="w-full text-left min-w-[640px]">
          <thead className="border-b border-border">
            <tr>
              {['Order','Table','Time','Items','Total','Status','Actions'].map((h) => (
                <th key={h} className="px-4 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-16 text-center">
                <Loader2 size={22} className="animate-spin text-saffron mx-auto"/>
              </td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-16 text-center">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-12 h-12 bg-paper-dark rounded-2xl flex items-center justify-center">
                    <ClipboardList size={22} className="text-ink-soft"/>
                  </div>
                  <p className="text-ink-soft text-sm">No {tab} orders</p>
                </div>
              </td></tr>
            ) : filtered.map((order) => (
              <tr key={order.id} className="hover:bg-paper-dark/40 transition-colors">
                <td className="px-4 py-3">
                  <button onClick={() => setDetailOrder(order)}
                    className="font-mono text-xs font-bold text-saffron hover:underline">
                    #{order.id.slice(0,8).toUpperCase()}
                  </button>
                </td>
                <td className="px-4 py-3 text-sm font-medium text-ink">
                  {order.table_name || (order.table_id ? `T-${order.table_id.slice(0,6)}` : 'Takeaway')}
                </td>
                <td className="px-4 py-3 text-sm text-ink-soft whitespace-nowrap">{formatTime(order.created_at)}</td>
                <td className="px-4 py-3 text-sm text-ink max-w-[180px]">
                  <span className="line-clamp-2 text-ink-soft">
                    {order.items.map((i) => `${i.quantity}× ${i.name_en ?? '?'}`).join(', ')}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm font-bold text-ink whitespace-nowrap">
                  Rs {Number(order.grand_total).toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={order.status as BadgeStatus} size="sm"/>
                </td>
                <td className="px-4 py-3"><ActionCell order={order}/></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order detail drawer */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-end md:items-center justify-center p-0 md:p-6"
          onClick={() => setDetailOrder(null)}>
          <div className="bg-paper w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-5 max-h-[85vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-fraunces text-xl font-bold text-ink">
                #{detailOrder.id.slice(0,8).toUpperCase()}
              </h2>
              <button onClick={() => setDetailOrder(null)} className="p-2 rounded-xl hover:bg-paper-dark text-ink-soft">
                <X size={18}/>
              </button>
            </div>

            <div className="space-y-1 text-sm mb-4">
              <p className="text-ink-soft">Table: <span className="font-semibold text-ink">{detailOrder.table_name || 'Takeaway'}</span></p>
              <p className="text-ink-soft">Time: <span className="font-semibold text-ink">{formatTime(detailOrder.created_at)}</span></p>
              <p className="text-ink-soft">Status: <StatusBadge status={detailOrder.status as BadgeStatus} size="sm"/></p>
            </div>

            <div className="border border-border rounded-xl overflow-hidden mb-4">
              <table className="w-full text-sm">
                <thead className="bg-paper-dark">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-ink-soft uppercase">Item</th>
                    <th className="px-3 py-2 text-center text-xs font-semibold text-ink-soft uppercase">Qty</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-ink-soft uppercase">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {detailOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-medium text-ink">{item.name_en ?? '—'}
                        {item.special_instructions && (
                          <p className="text-xs text-ink-soft italic">{item.special_instructions}</p>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center text-ink-soft">{item.quantity}</td>
                      <td className="px-3 py-2 text-right font-semibold text-ink">Rs {Number(item.subtotal).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-border">
                  <tr>
                    <td colSpan={2} className="px-3 py-2 font-bold text-ink">Total</td>
                    <td className="px-3 py-2 text-right font-bold text-saffron text-base">
                      Rs {Number(detailOrder.grand_total).toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex flex-col gap-2">
              <ActionCell order={detailOrder}/>
              <button onClick={() => printBill(detailOrder, cafeName)}
                className="h-10 w-full border border-border rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-paper-dark">
                <Printer size={15}/> Print Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)}/>}
    </div>
  );
}
