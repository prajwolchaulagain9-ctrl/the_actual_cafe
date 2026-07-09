'use client';

import { useEffect, useState } from 'react';
import { Calendar, DollarSign, Loader2, TrendingUp, Users } from 'lucide-react';
import { listCustomers, type Customer } from '@/lib/services/customerService';
import LoadError from '@/components/shared/LoadError';

export default function AdminCustomerAnalyticsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = () => {
    listCustomers()
      .then((data) => { setCustomers(data); setLoadError(null); })
      .catch(() => setLoadError('Could not load customers.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-soft">
        <Loader2 size={24} className="animate-spin text-forest mr-2" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-6 md:p-10 max-w-6xl mx-auto">
        <LoadError message={loadError} onRetry={load} />
      </div>
    );
  }

  const totalCustomers = customers.length;
  const totalVisits = customers.reduce((sum, c) => sum + c.total_visits, 0);
  const totalSpent = customers.reduce((sum, c) => sum + Number(c.total_spent || 0), 0);

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full pb-20 font-jakarta">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink font-fraunces">Customer Analytics</h1>
        <p className="text-sm text-ink-soft mt-1">Insights into your customer base and their behaviour.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Total Customers', value: totalCustomers, icon: Users, bg: 'bg-forest-light', color: 'text-forest' },
          { label: 'Total Visits', value: totalVisits, icon: TrendingUp, bg: 'bg-saffron-light', color: 'text-saffron' },
          { label: 'Lifetime Value', value: `Rs ${totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, icon: DollarSign, bg: 'bg-turmeric-light', color: 'text-turmeric' },
        ].map((stat) => (
          <div key={stat.label} className="bg-paper border border-border rounded-2xl p-5 shadow-card flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center shrink-0`}>
              <stat.icon size={20} className={stat.color} />
            </div>
            <div>
              <p className="text-sm text-ink-soft font-medium">{stat.label}</p>
              <p className="text-2xl font-bold text-ink mt-0.5">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-paper border border-border rounded-2xl overflow-hidden shadow-card">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="font-bold text-ink">Customer Directory</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper border-b border-border">
              <tr>
                <th className="px-5 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider">Customer</th>
                <th className="px-5 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider">Phone</th>
                <th className="px-5 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider">Visits</th>
                <th className="px-5 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider">Total Spent</th>
                <th className="px-5 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider">Khata Balance</th>
                <th className="px-5 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider text-right">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-paper/50 transition-colors">
                  <td className="px-5 py-3 font-semibold text-ink">{c.name || 'Guest'}</td>
                  <td className="px-5 py-3 text-ink-soft">{c.phone}</td>
                  <td className="px-5 py-3 font-semibold text-ink">{c.total_visits}</td>
                  <td className="px-5 py-3 font-semibold text-forest">Rs {Number(c.total_spent).toFixed(2)}</td>
                  <td className="px-5 py-3">
                    {Number(c.khata_balance) > 0 ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-crimson-light text-crimson">
                        Rs {Number(c.khata_balance).toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-ink-soft text-xs">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right text-ink-soft text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={13} />
                      {new Date(c.created_at).toLocaleDateString()}
                    </span>
                  </td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-ink-soft text-sm">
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
