import type { ReceiptDocument } from '@/lib/receipt';
import api from '@/lib/api';

export { amountInWords } from '@/lib/receipt';

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => (
    ch === '&' ? '&amp;'
      : ch === '<' ? '&lt;'
      : ch === '>' ? '&gt;'
      : ch === '"' ? '&quot;'
      : '&#39;'
  ));
}

function money(v: number): string {
  return v.toFixed(2);
}

/**
 * Renders the server-built receipt document as an 80mm print window.
 *
 * The document comes from GET /orders/:id/print-payload so the web receipt and
 * the Flutter thermal-printer receipt always show identical figures.
 */
export function renderBillHtml(doc: ReceiptDocument): string {
  const issued = new Date(doc.issued_at);
  const dateStr = issued.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: doc.timezone });
  const timeStr = issued.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: doc.timezone });

  const rows = doc.lines.map((line) => `<tr>
      <td class="td-l">${line.sn}</td>
      <td class="td-l">${esc(line.name_en)}</td>
      <td class="td-c">${line.quantity}</td>
      <td class="td-r">${money(line.unit_price)}</td>
      <td class="td-r">${money(line.line_total)}</td>
    </tr>`).join('');

  const t = doc.totals;
  const discountRows = [
    t.discount > 0 ? `<tr class="sum-row"><td colspan="4">Discount</td><td class="td-r">-${money(t.discount)}</td></tr>` : '',
    t.loyalty_discount > 0 ? `<tr class="sum-row"><td colspan="4">Loyalty Discount</td><td class="td-r">-${money(t.loyalty_discount)}</td></tr>` : '',
  ].join('');

  // A 0% cafe (below the VAT threshold) must not show a tax line at all.
  const vatRows = t.vat_percentage > 0
    ? `<tr class="sum-row"><td colspan="4">Taxable Amount</td><td class="td-r">${money(t.taxable)}</td></tr>
       <tr class="sum-row"><td colspan="4">${t.vat_percentage}% VAT</td><td class="td-r">${money(t.vat_amount)}</td></tr>`
    : '';

  const footerText = doc.footer.text_en ?? `Thank you for visiting ${doc.cafe.name}!`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Tax Invoice — ${esc(doc.bill_number)}</title>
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
    <p class="cafe-name">${esc(doc.cafe.name)}</p>
    ${doc.cafe.address ? `<p>${esc(doc.cafe.address)}</p>` : ''}
    ${doc.cafe.phone ? `<p>Phone: ${esc(doc.cafe.phone)}</p>` : ''}
    ${doc.cafe.pan_number ? `<p>PAN/VAT No: ${esc(doc.cafe.pan_number)}</p>` : ''}
    <p class="tax-inv">TAX INVOICE</p>
  </div>

  <hr/>

  <table>
    <tr><td>Bill No.:</td><td class="r bold">${esc(doc.bill_number)}</td></tr>
    <tr><td>Bill Date:</td><td class="r">${dateStr} ${timeStr}</td></tr>
    <tr><td>Table:</td><td class="r">${esc(doc.order.table_name ?? 'Takeaway')}</td></tr>
    ${doc.order.payment_method ? `<tr><td>Payment:</td><td class="r">${esc(doc.order.payment_method.toUpperCase())}</td></tr>` : ''}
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
    <tr class="sum-row"><td colspan="4">Sub Total</td><td class="td-r">${money(t.gross)}</td></tr>
    ${discountRows}
    ${vatRows}
    <tr class="grand"><td colspan="4">Grand Total (${esc(doc.currency)})</td><td class="td-r">${money(t.grand_total)}</td></tr>
  </table>

  <p class="words">In Words: ${esc(t.grand_total_in_words)}</p>

  <hr class="dash"/>
  <div class="c" style="font-size:10px;margin-top:4px">
    <p>${esc(footerText)}</p>
  </div>

  <script>window.onafterprint=function(){window.close();}</script>
</body>
</html>`;
}

/**
 * Fetches the canonical receipt for an order and opens a print-ready window.
 * Returns false if the pop-up was blocked so callers can warn the user.
 */
export async function printBill(orderId: string): Promise<boolean> {
  const { data } = await api.get<ReceiptDocument>(`/orders/${orderId}/print-payload`);

  // Open synchronously-ish after the await: some browsers still allow this when
  // the call originates from a click handler.
  const win = window.open('', '_blank', 'width=420,height=700');
  if (!win) return false;
  win.document.write(renderBillHtml(data));
  win.document.close();
  return true;
}
