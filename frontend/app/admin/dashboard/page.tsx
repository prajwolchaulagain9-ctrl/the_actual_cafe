'use client';

import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, DollarSign, EyeOff, Loader2, Package, Star, Users } from 'lucide-react';
import { PriceTag } from '@/components/shared';
import { getPlatformSummary, getHourlyHeatmap, type PlatformSummary, type HourlyReportRow } from '@/lib/services/reportService';
function money(value: number | string): number {
  return Number(value || 0);
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [hourly, setHourly] = useState<HourlyReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    Promise.all([getPlatformSummary(), getHourlyHeatmap().catch(() => [])])
      .then(([s, h]) => {
        setSummary(s);
        setHourly(h);
      })
      .catch((err) => {
        if (err?.response?.status === 403) {
          setAccessDenied(true);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const chartRows = hourly.map((row) => ({ name: `${row.hour}:00`, orders: row.orders }));
  const stats = [
    { label: 'Total Revenue', value: <PriceTag amount={money(summary?.total_revenue || 0)} className="text-3xl font-bold text-ink" />, icon: DollarSign, iconBox: 'bg-forest-light', iconColor: 'text-forest' },
    { label: 'Total Orders', value: summary?.total_orders || 0, icon: Package, iconBox: 'bg-saffron-light', iconColor: 'text-saffron' },
    { label: 'Avg Order Value', value: <PriceTag amount={money(summary?.avg_order_value || 0)} className="text-3xl font-bold text-ink" />, icon: DollarSign, iconBox: 'bg-turmeric-light', iconColor: 'text-turmeric' },
    { label: 'Paid Revenue', value: <PriceTag amount={money(summary?.paid_revenue || 0)} className="text-3xl font-bold text-ink" />, icon: DollarSign, iconBox: 'bg-forest-light', iconColor: 'text-forest' },
    { label: 'Reviews', value: summary?.reviews || 0, icon: Star, iconBox: 'bg-crimson-light', iconColor: 'text-crimson' },
  ];

  if (loading) {
    return (
      <div className="min-h-screen p-8 flex items-center justify-center text-ink-soft">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading report...
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen p-8 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <EyeOff size={28} className="text-gray-400" />
        </div>
        <h2 className="text-xl font-bold text-ink mb-2">Analytics Access Restricted</h2>
        <p className="text-ink-soft max-w-md">
          You don&apos;t have permission to view analytics. Ask the cafe owner to enable analytics access for your account.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 w-full max-w-7xl mx-auto pb-20">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink mb-1">Admin Dashboard</h1>
          <p className="text-ink-soft text-sm">Cafe performance, revenue, and usage.</p>
        </div>
        <a href="/admin/cafes" className="min-h-11 px-4 rounded-lg bg-forest text-white text-sm font-semibold inline-flex items-center justify-center gap-2">
          <Building2 size={18} /> Edit cafe profile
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
          <h2 className="text-lg font-bold text-ink mb-4">Orders by Hour</h2>
          <div className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows} margin={{ top: 8, right: 8, left: -12, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" angle={-35} textAnchor="end" interval={0} tick={{ fill: '#6B7280', fontSize: 12 }} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} allowDecimals={false} />
                <Tooltip formatter={(value) => [`${value}`, 'Orders']} />
                <Bar dataKey="orders" fill="#92400E" radius={[6, 6, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-border rounded-lg p-5 shadow-card">
          <h2 className="text-lg font-bold text-ink mb-4 flex items-center gap-2"><Users size={19} /> Traffic</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-paper-dark p-4">
              <p className="text-xs font-semibold text-ink-soft">Customers</p>
              <p className="text-2xl font-bold text-ink mt-1">{summary?.customers || 0}</p>
            </div>
            <div className="rounded-lg bg-paper-dark p-4">
              <p className="text-xs font-semibold text-ink-soft">Reviews</p>
              <p className="text-2xl font-bold text-ink mt-1">{summary?.reviews || 0}</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
