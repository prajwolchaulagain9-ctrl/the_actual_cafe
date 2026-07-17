import type { CafeProfile } from '@/lib/services/cafeService';
import type { OrderResponse } from '@/lib/services/orderService';

export function amountInWords(amount: number): string {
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

/**
 * Opens a print-ready 80mm tax-invoice window for the given order.
 * Returns false if the pop-up was blocked so callers can warn the user.
 */
export function printBill(order: OrderResponse, cafe: CafeProfile): boolean {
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
