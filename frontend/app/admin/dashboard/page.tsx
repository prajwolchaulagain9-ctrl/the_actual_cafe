'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, DollarSign, Loader2, Package, Star, Users } from 'lucide-react';
import { PriceTag } from '@/components/shared';
import { getPlatformSummary, type PlatformSummary } from '@/lib/services/reportService';

function money(value: number | string): number {
  return Number(value || 0);
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPlatformSummary()
      .then(setSummary)
      .finally(() => setLoading(false));
  }, []);

  const cafeRows = useMemo(() => summary?.cafes ?? [], [summary]);
  const chartRows = cafeRows.slice(0, 8).map((cafe) => ({ name: cafe.name, revenue: money(cafe.revenue) }));
  const stats = [
    { label: 'Total Revenue', value: <PriceTag amount={money(summary?.total_revenue || 0)} className="text-3xl font-bold text-ink" />, icon: DollarSign, iconBox: 'bg-forest-light', iconColor: 'text-forest' },
    { label: 'Total Orders', value: summary?.total_orders || 0, icon: Package, iconBox: 'bg-saffron-light', iconColor: 'text-saffron' },
    { label: 'Avg Order Value', value: <PriceTag amount={money(summary?.avg_order_value || 0)} className="text-3xl font-bold text-ink" />, icon: DollarSign, iconBox: 'bg-turmeric-light', iconColor: 'text-turmeric' },
    { label: 'Active Cafes', value: summary?.active_cafes || 0, icon: Building2, iconBox: 'bg-forest-light', iconColor: 'text-forest' },
    { label: 'Reviews', value: summary?.reviews || 0, icon: Star, iconBox: 'bg-crimson-light', iconColor: 'text-crimson' },
  ];

  if (loading) {
    return (
      <div className="min-h-screen p-8 flex items-center justify-center text-ink-soft">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading platform report...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 w-full max-w-7xl mx-auto pb-20">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink mb-1">System Admin Dashboard</h1>
          <p className="text-ink-soft text-sm">Platform-wide cafe performance, revenue, and usage.</p>
        </div>
        <a href="/admin/cafes" className="min-h-11 px-4 rounded-lg bg-forest text-white text-sm font-semibold inline-flex items-center justify-center gap-2">
          <Building2 size={18} /> Add or manage cafes
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white p-5 rounded-lg border border-border shadow-card">
            <div className={`w-11 h-11 rounded-lg ${stat.iconBox} flex items-center justify-center mb-4`}>
              <stat.icon size={22} className={stat.iconColor} />
            </div>
            <p className="text-sm text-ink-soft font-semibold">{stat.label}</p>
            <div className="mt-1 text-3xl font-bold text-ink">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_1fr] gap-6">
        <section className="bg-white border border-border rounded-lg p-5 shadow-card">
          <h2 className="text-lg font-bold text-ink mb-4">Revenue by Cafe</h2>
          <div className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows} margin={{ top: 8, right: 8, left: -12, bottom: 56 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" angle={-35} textAnchor="end" interval={0} tick={{ fill: '#6B7280', fontSize: 12 }} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} tickFormatter={(value) => `Rs ${value}`} />
                <Tooltip formatter={(value) => [`Rs ${Number(value).toLocaleString()}`, 'Revenue']} />
                <Bar dataKey="revenue" fill="#1A6B4A" radius={[6, 6, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-border rounded-lg p-5 shadow-card">
          <h2 className="text-lg font-bold text-ink mb-4 flex items-center gap-2"><Users size={19} /> Platform Traffic</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-paper-dark p-4">
              <p className="text-xs font-semibold text-ink-soft">Customers</p>
              <p className="text-2xl font-bold text-ink mt-1">{summary?.customers || 0}</p>
            </div>
            <div className="rounded-lg bg-paper-dark p-4">
              <p className="text-xs font-semibold text-ink-soft">Cafes tracked</p>
              <p className="text-2xl font-bold text-ink mt-1">{cafeRows.length}</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {cafeRows.slice(0, 6).map((cafe) => (
              <div key={cafe.cafe_id} className="flex items-center justify-between border-b border-border pb-3 last:border-0">
                <div className="min-w-0">
                  <p className="font-semibold text-ink truncate">{cafe.name}</p>
                  <p className="text-xs text-ink-soft">{cafe.orders} orders</p>
                </div>
                <PriceTag amount={money(cafe.revenue)} size="sm" />
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="bg-white border border-border rounded-lg shadow-card overflow-hidden">
        <div className="p-5 border-b border-border">
          <h2 className="text-lg font-bold text-ink">Cafe Revenue Table</h2>
          <p className="text-sm text-ink-soft mt-1">Operational visibility across every cafe workspace.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-paper-dark text-ink-soft">
              <tr>
                <th className="text-left p-4 font-semibold">Cafe</th>
                <th className="text-left p-4 font-semibold">Status</th>
                <th className="text-right p-4 font-semibold">Orders</th>
                <th className="text-right p-4 font-semibold">Gross revenue</th>
                <th className="text-right p-4 font-semibold">Paid revenue</th>
              </tr>
            </thead>
            <tbody>
              {cafeRows.map((cafe) => (
                <tr key={cafe.cafe_id} className="border-t border-border">
                  <td className="p-4 font-semibold text-ink">{cafe.name}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-md text-xs font-bold ${cafe.is_active ? 'bg-forest-light text-forest' : 'bg-crimson-light text-crimson'}`}>
                      {cafe.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="p-4 text-right text-ink-soft">{cafe.orders}</td>
                  <td className="p-4 text-right"><PriceTag amount={money(cafe.revenue)} size="sm" /></td>
                  <td className="p-4 text-right"><PriceTag amount={money(cafe.paid_revenue)} size="sm" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
