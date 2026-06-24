'use client';

import { useEffect, useState } from 'react';
import { Loader2, Users, TrendingUp, DollarSign, Calendar } from 'lucide-react';
import { listCustomers, type Customer } from '@/lib/services/customerService';

export default function AdminCustomerAnalyticsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listCustomers()
      .then(setCustomers)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-saffron" /></div>;

  const totalCustomers = customers.length;
  const totalVisits = customers.reduce((sum, c) => sum + c.total_visits, 0);
  const totalSpent = customers.reduce((sum, c) => sum + Number(c.total_spent || 0), 0);

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full pb-20">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Customer Analytics</h1>
        <p className="text-sm text-ink-soft mt-1">Insights into your customer base and their behavior.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white p-5 rounded-lg border border-border flex items-start gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
            <Users size={24} />
          </div>
          <div>
            <p className="text-sm text-ink-soft font-semibold">Total Customers</p>
            <p className="text-2xl font-bold text-ink">{totalCustomers}</p>
          </div>
        </div>
        <div className="bg-white p-5 rounded-lg border border-border flex items-start gap-4">
          <div className="p-3 bg-green-50 text-green-600 rounded-lg">
            <TrendingUp size={24} />
          </div>
          <div>
            <p className="text-sm text-ink-soft font-semibold">Total Visits</p>
            <p className="text-2xl font-bold text-ink">{totalVisits}</p>
          </div>
        </div>
        <div className="bg-white p-5 rounded-lg border border-border flex items-start gap-4">
          <div className="p-3 bg-saffron/10 text-saffron rounded-lg">
            <DollarSign size={24} />
          </div>
          <div>
            <p className="text-sm text-ink-soft font-semibold">Lifetime Value</p>
            <p className="text-2xl font-bold text-ink">Rs. {totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-border rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-paper">
          <h2 className="font-semibold text-ink">Customer Directory</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-ink-soft font-semibold border-b border-border">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Total Visits</th>
                <th className="px-5 py-3">Total Spent</th>
                <th className="px-5 py-3">Khata Balance</th>
                <th className="px-5 py-3 text-right">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.map(c => (
                <tr key={c.id} className="hover:bg-paper/50">
                  <td className="px-5 py-3 font-medium text-ink">{c.name || 'Guest'}</td>
                  <td className="px-5 py-3 text-ink-soft">{c.phone}</td>
                  <td className="px-5 py-3 font-semibold">{c.total_visits}</td>
                  <td className="px-5 py-3 text-green-600 font-medium">Rs. {Number(c.total_spent).toFixed(2)}</td>
                  <td className="px-5 py-3">
                    {Number(c.khata_balance) > 0 ? (
                      <span className="text-red-600 font-semibold">Rs. {Number(c.khata_balance).toFixed(2)}</span>
                    ) : (
                      <span className="text-ink-soft">None</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right text-ink-soft text-xs flex items-center justify-end gap-1.5">
                    <Calendar size={14} />
                    {new Date(c.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-ink-soft">
                    No customers found. Customers are automatically tracked when they scan the QR code.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
