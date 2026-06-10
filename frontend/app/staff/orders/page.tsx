'use client';
import { CheckCircle2 } from 'lucide-react';

const mockOrders = [
  { id: 'ORD-147', status: 'served', items: [{ name: 'Everest Cappuccino', qty: 2 }], total: 500, time: '10:45 AM', table: 'T-04' },
  { id: 'ORD-148', status: 'served', items: [{ name: 'Momo Set', qty: 1 }], total: 350, time: '11:15 AM', table: 'T-09' },
];

export default function OrdersPage() {
  return (
    <div className="p-4 md:p-8 h-full flex flex-col absolute inset-0 md:static pb-20 md:pb-4 bg-paper">
      <h1 className="text-2xl font-bold text-ink mb-6">Recent Orders</h1>
      <div className="flex-1 bg-white rounded-2xl border border-border overflow-hidden overflow-x-auto shadow-sm">
        <table className="w-full text-left min-w-[600px]">
          <thead className="bg-paper border-b border-border text-sm text-ink-soft">
            <tr>
              <th className="p-4 font-semibold">Order ID</th>
              <th className="p-4 font-semibold">Table</th>
              <th className="p-4 font-semibold">Time</th>
              <th className="p-4 font-semibold">Items</th>
              <th className="p-4 font-semibold">Total</th>
              <th className="p-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {mockOrders.map((order, i) => (
              <tr key={i} className="border-b border-border last:border-0 hover:bg-paper-dark transition-colors">
                <td className="p-4 font-bold text-ink">{order.id}</td>
                <td className="p-4 text-ink-soft font-medium">{order.table}</td>
                <td className="p-4 text-ink-soft font-medium">{order.time}</td>
                <td className="p-4 text-ink">{order.items.map(i => `${i.qty}x ${i.name}`).join(', ')}</td>
                <td className="p-4 font-bold text-ink">₨ {order.total}</td>
                <td className="p-4">
                  <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-forest-light text-forest flex items-center w-fit gap-1">
                    <CheckCircle2 size={12} /> {order.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
