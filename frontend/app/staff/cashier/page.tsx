'use client';
import { useEffect, useState, useCallback } from 'react';
import { Banknote, Building2, DollarSign, Loader2, Printer, RefreshCw, Smartphone } from 'lucide-react';
import { getCafeProfile, type CafeProfile } from '@/lib/services/cafeService';
import {
  listRecentOrders, payOrder,
  type OrderResponse, type PaymentMethod,
} from '@/lib/services/orderService';
import { Toast, type ToastType, StatusBadge, type BadgeStatus } from '@/components/shared';

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; icon: React.ElementType }[] = [
  { value: 'cash',  label: 'Cash',  icon: Banknote },
  { value: 'esewa', label: 'eSewa', icon: Smartphone },
  { value: 'bank',  label: 'Bank',  icon: Building2 },
];

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function amountInWords(amount: number): string {
  const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine',
    'Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  function convert(n: number): string {
    if (n === 0) return '';
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n/10)] + (n%10 ? ' ' + ones[n%10] : '');
    if (n < 1000) return ones[Math.floor(n/100)] + ' Hundred' + (n%100 ? ' ' + convert(n%100) : '');
    if (n < 100000) return convert(Math.floor(n/1000)) + ' Thousand' + (n%1000 ? ' ' + convert(n%1000) : '');
    if (n < 10000000) return convert(Math.floor(n/100000)) + ' Lakh' + (n%100000 ? ' ' + convert(n%100000) : '');
    return convert(Math.floor(n/10000000)) + ' Crore' + (n%10000000 ? ' ' + convert(n%10000000) : '');
  }
  const rupees = Math.floor(amount);
  const paisa  = Math.round((amount - rupees) * 100);
  let result = convert(rupees) + ' Rupees';
  if (paisa > 0) result += ' and ' + convert(paisa) + ' Paisa';
  return result + ' Only';
}

function printBill(order: OrderResponse, cafe: CafeProfile): boolean {
  const grand      = Number(order.grand_total);
  const taxable    = Number((grand / 1.13).toFixed(2));
  const vatAmt     = Number((grand - taxable).toFixed(2));
  const billNo     = order.bill_number || order.id.slice(0, 8).toUpperCase();

  const now        = new Date();
  const dateStr    = now.toLocaleDateString('en-NP', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timeStr    = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let sn = 1;
  const rows = order.items.map((i) => {
    const rate = Math.round(Number(i.unit_price) / 10) * 10;
    const amt  = rate * i.quantity;
    return `<tr>
      <td class="td-l">${sn++}</td>
      <td class="td-l">${i.name_en ?? '—'}</td>
      <td class="td-c">${i.quantity}</td>
      <td class="td-r">${rate.toFixed(2)}</td>
      <td class="td-r">${amt.toFixed(2)}</td>
    </tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Tax Invoice — ${billNo}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Courier New',monospace;font-size:11.5px;width:80mm;margin:0 auto;padding:8px 10px;color:#111}
    .c{text-align:center}
    .r{text-align:right}
    .bold{font-weight:bold}
    .cafe-name{font-size:15px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px}
    .tax-inv{font-size:13px;font-weight:bold;border:1px solid #111;display:inline-block;padding:1px 8px;margin:4px 0}
    hr{border:none;border-top:1px solid #555;margin:5px 0}
    hr.dash{border-top:1px dashed #777}
    table{width:100%;border-collapse:collapse}
    .th-l{text-align:left;padding:2px 3px;border-bottom:1px solid #333;font-size:10px}
    .th-c{text-align:center;padding:2px 3px;border-bottom:1px solid #333;font-size:10px}
    .th-r{text-align:right;padding:2px 3px;border-bottom:1px solid #333;font-size:10px}
    .td-l{padding:2px 3px;text-align:left;vertical-align:top}
    .td-c{padding:2px 3px;text-align:center;vertical-align:top}
    .td-r{padding:2px 3px;text-align:right;vertical-align:top}
    .sum-row td{padding:2px 3px}
    .grand td{font-weight:bold;font-size:13px;border-top:2px solid #111;padding-top:4px}
    .words{font-size:10px;margin-top:5px;font-style:italic}
    .no-print{text-align:center;padding-bottom:12px;border-bottom:1px dashed #ccc;margin-bottom:12px}
    .print-btn{background:#111;color:#fff;border:none;padding:8px 16px;font-size:13px;border-radius:6px;cursor:pointer;font-family:inherit;font-weight:bold}
    .print-btn:hover{background:#333}
    @media print{
      @page{margin:3mm}
      body{padding:4px}
      .no-print{display:none !important}
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button class="print-btn" onclick="window.print()">🖨️ Print Bill</button>
  </div>
  <div class="c">
    <p class="cafe-name">${cafe.name}</p>
    ${cafe.address   ? `<p>${cafe.address}</p>`              : ''}
    ${cafe.phone     ? `<p>Phone: ${cafe.phone}</p>`         : ''}
    ${cafe.vat_number? `<p>VAT No: ${cafe.vat_number}</p>`  : ''}
    <p class="tax-inv">TAX INVOICE</p>
  </div>

  <hr/>

  <table>
    <tr><td>Bill No.:</td><td class="r bold">${billNo}</td></tr>
    <tr><td>Bill Date:</td><td class="r">${dateStr} ${timeStr}</td></tr>
    <tr><td>Table:</td><td class="r">${order.table_name || 'Takeaway'}</td></tr>
    ${order.payment_method ? `<tr><td>Payment:</td><td class="r">${order.payment_method.toUpperCase()}</td></tr>` : ''}
  </table>

  <hr class="dash"/>

  <table>
    <thead>
      <tr>
        <th class="th-l" style="width:18px">SN</th>
        <th class="th-l">Description</th>
        <th class="th-c">QTY</th>
        <th class="th-r">RATE</th>
        <th class="th-r">AMT</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <hr class="dash"/>

  <table>
    <tr class="sum-row"><td colspan="4">Sub Total (Inclusive)</td><td class="td-r">${grand.toFixed(2)}</td></tr>
    <tr class="sum-row"><td colspan="4">Taxable Amount</td><td class="td-r">${taxable.toFixed(2)}</td></tr>
    <tr class="sum-row"><td colspan="4">13% VAT</td><td class="td-r">${vatAmt.toFixed(2)}</td></tr>
    <tr class="grand"><td colspan="4">Grand Total (NPR)</td><td class="td-r">${grand.toFixed(2)}</td></tr>
  </table>

  <p class="words">In Words: ${amountInWords(grand)}</p>

  <hr class="dash"/>
  <div class="c" style="font-size:10px;margin-top:4px">
    <p>Thank you for visiting ${cafe.name}!</p>
  </div>

  <script>window.onafterprint=function(){window.close();}</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=420,height=700');
  if (!win) { return false; }
  win.document.write(html);
  win.document.close();
  return true;
}

export default function CashierPage() {
  const [orders, setOrders]   = useState<OrderResponse[]>([]);
  const [cafe, setCafe]       = useState<CafeProfile>({ id: 'fallback-cafe', name: 'Our Cafe', address: null, phone: null, description: null, image_url: null, logo_url: null });
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [toast, setToast]       = useState<{ msg: string; type: ToastType } | null>(null);

  const handlePrint = useCallback((order: OrderResponse) => {
    if (!printBill(order, cafe)) {
      setToast({ msg: 'Please allow pop-ups to print bills.', type: 'warning' });
    }
  }, [cafe]);

  const loadOrders = useCallback(() => {
    setLoading(true);
    listRecentOrders({ limit: 60 })
      .then(setOrders)
      .catch(() => setToast({ msg: 'Failed to load orders.', type: 'error' }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOrders();
    getCafeProfile().then(setCafe).catch(() => undefined);
  }, [loadOrders]);

  useEffect(() => {
    const onOrderEvent = () => loadOrders();
    window.addEventListener('staff-order-event', onOrderEvent);
    window.addEventListener('staff-notification', onOrderEvent);
    return () => {
      window.removeEventListener('staff-order-event', onOrderEvent);
      window.removeEventListener('staff-notification', onOrderEvent);
    };
  }, [loadOrders]);

  const handlePay = async (order: OrderResponse, method: PaymentMethod) => {
    setPayingId(order.id);
    try {
      const updated = await payOrder(order.id, method);
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      setToast({ msg: `Paid — ${method}`, type: 'success' });
      handlePrint(updated);
    } catch {
      setToast({ msg: 'Payment failed.', type: 'error' });
    } finally { setPayingId(null); }
  };

  const servedOrders   = orders.filter((o) => o.status === 'served');
  const recentOrders   = orders.filter((o) => ['completed', 'billed', 'cancelled'].includes(o.status)).slice(0, 15);

  return (
    <div className="font-jakarta p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto pb-24">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces flex items-center gap-2">
            <DollarSign size={22} className="text-saffron" /> Cashier
          </h1>
          <p className="text-sm text-ink-soft mt-0.5">Process payments and print bills</p>
        </div>
        <button onClick={loadOrders} disabled={loading}
          className="h-10 px-4 border border-border text-ink rounded-xl text-sm font-semibold hover:bg-paper-dark flex items-center gap-2 disabled:opacity-50">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Pending payments */}
      <section className="flex flex-col gap-4">
        {servedOrders.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-saffron rounded-full" />
            <h2 className="text-base font-bold text-ink">Awaiting Payment</h2>
            <span className="bg-saffron-light text-saffron text-xs font-bold px-2 py-0.5 rounded-full">
              {servedOrders.length}
            </span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-ink-soft gap-2">
            <Loader2 size={22} className="animate-spin text-saffron" /> Loading…
          </div>
        ) : servedOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center bg-paper border border-border rounded-2xl shadow-card">
            <div className="w-14 h-14 rounded-2xl bg-paper-dark flex items-center justify-center mb-4">
              <DollarSign size={26} className="text-ink-soft" />
            </div>
            <p className="font-semibold text-ink">No pending payments</p>
            <p className="text-sm text-ink-soft mt-1">Served orders will appear here.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {servedOrders.map((order) => (
              <div key={order.id} className="bg-paper border border-border rounded-2xl shadow-card p-5">
                <div className="flex flex-col md:flex-row md:items-start gap-5">
                  {/* Order info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-ink bg-paper-dark px-2.5 py-1 rounded-lg">
                        #{order.id.slice(0, 8)}
                      </span>
                      <span className="text-sm font-semibold text-ink-soft">
                        {order.table_name || (order.table_id ? `Table ${order.table_id.slice(0,6)}` : 'Takeaway')}
                      </span>
                      <span className="text-xs text-ink-soft">{formatTime(order.created_at)}</span>
                    </div>

                    {/* Items */}
                    <div className="border border-border rounded-xl overflow-hidden mb-3">
                      <table className="w-full text-sm">
                        <tbody className="divide-y divide-border">
                          {order.items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-3 py-2 text-ink">{item.name_en ?? '—'}</td>
                              <td className="px-3 py-2 text-center text-ink-soft">{item.quantity}</td>
                              <td className="px-3 py-2 text-right font-semibold text-ink">
                                Rs {Number(item.subtotal).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t-2 border-border bg-paper-dark">
                          <tr>
                            <td colSpan={2} className="px-3 py-2 font-bold text-ink">Total</td>
                            <td className="px-3 py-2 text-right font-bold text-saffron text-base">
                              Rs {Number(order.grand_total).toLocaleString()}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* Payment actions */}
                  <div className="shrink-0 flex flex-col gap-2 md:min-w-[180px]">
                    <p className="text-xs font-bold text-ink-soft uppercase tracking-wide">Collect Payment</p>
                    <div className="grid grid-cols-3 md:grid-cols-1 gap-2">
                      {PAYMENT_OPTIONS.map((opt) => (
                        <button key={opt.value}
                          onClick={() => handlePay(order, opt.value)}
                          disabled={!!payingId}
                          className="h-11 px-3 bg-saffron hover:bg-saffron-dark text-white rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors">
                          {payingId === order.id
                            ? <Loader2 size={14} className="animate-spin" />
                            : <opt.icon size={14} />}
                          <span className="hidden sm:inline">{opt.label}</span>
                          <span className="sm:hidden text-xs">{opt.label}</span>
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => handlePrint(order)}
                      className="h-10 px-4 border border-border text-ink rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-paper-dark transition-colors">
                      <Printer size={14} /> Print Bill
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent completed */}
      {recentOrders.length > 0 && (
        <section className="flex flex-col gap-3">
          <p className="text-xs font-bold text-ink-soft uppercase tracking-wider">Recently Completed</p>

          {/* Mobile: compact card list */}
          <div className="md:hidden bg-paper border border-border rounded-2xl overflow-hidden shadow-card divide-y divide-border">
            {recentOrders.map((o) => (
              <div key={o.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-ink">#{o.id.slice(0, 8)}</span>
                    <span className="text-xs text-ink-soft truncate">
                      {o.table_name || (o.table_id ? `T-${o.table_id.slice(0, 6)}` : 'Takeaway')}
                    </span>
                    <span className="text-xs text-ink capitalize">{o.payment_method || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm font-bold text-ink">
                      Rs {Number(o.grand_total).toLocaleString()}
                    </span>
                    <StatusBadge status={o.status as BadgeStatus} size="sm" />
                  </div>
                </div>
                <button
                  onClick={() => handlePrint(o)}
                  className="shrink-0 h-9 px-3 border border-border text-ink rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-paper-dark transition-colors"
                >
                  <Printer size={12} /> Print
                </button>
              </div>
            ))}
          </div>

          {/* Desktop: table */}
          <div className="hidden md:block bg-paper border border-border rounded-2xl overflow-x-auto shadow-card">
            <table className="w-full min-w-[480px]">
              <thead className="border-b border-border">
                <tr>
                  {['Order', 'Table', 'Payment', 'Total', 'Status', 'Bill'].map((h) => (
                    <th key={h} className="px-4 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-paper-dark/40 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-ink">#{o.id.slice(0, 8)}</td>
                    <td className="px-4 py-3 text-sm text-ink">
                      {o.table_name || (o.table_id ? `T-${o.table_id.slice(0,6)}` : 'Takeaway')}
                    </td>
                    <td className="px-4 py-3 text-sm text-ink capitalize">{o.payment_method || '—'}</td>
                    <td className="px-4 py-3 text-sm font-bold text-ink">
                      Rs {Number(o.grand_total).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status as BadgeStatus} size="sm" />
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => handlePrint(o)}
                        className="h-8 px-3 border border-border text-ink rounded-lg text-xs font-semibold flex items-center gap-1.5 hover:bg-paper-dark transition-colors">
                        <Printer size={12} /> Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}

