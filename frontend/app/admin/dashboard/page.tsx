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
        if (err?.response?.status === 403) setAccessDenied(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const chartRows = hourly.map((row) => ({ name: `${row.hour}:00`, orders: row.orders }));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-soft">
        <Loader2 size={24} className="animate-spin text-forest mr-2" /> Loading report...
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-8">
        <div className="w-16 h-16 bg-paper-dark rounded-2xl flex items-center justify-center mb-4">
          <EyeOff size={28} className="text-ink-soft" />
        </div>
        <h2 className="text-xl font-bold text-ink font-fraunces mb-2">Analytics Access Restricted</h2>
        <p className="text-ink-soft max-w-md text-sm">
          You don&apos;t have permission to view analytics. Ask the cafe owner to enable analytics access for your account.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 w-full max-w-7xl mx-auto pb-20 font-jakarta">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Admin Dashboard</h1>
          <p className="text-sm text-ink-soft mt-1">Cafe performance, revenue, and usage.</p>
        </div>
        <a
          href="/admin/cafes"
          className="h-10 px-4 rounded-xl bg-forest text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-forest/90 transition-colors self-start md:self-auto"
        >
          <Building2 size={16} /> Edit cafe profile
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {[
          { label: 'Total Revenue', value: <PriceTag amount={money(summary?.total_revenue || 0)} className="text-2xl font-bold text-ink" />, icon: DollarSign, bg: 'bg-forest-light', color: 'text-forest' },
          { label: 'Total Orders', value: <p className="text-2xl font-bold text-ink mt-1">{summary?.total_orders || 0}</p>, icon: Package, bg: 'bg-saffron-light', color: 'text-saffron' },
          { label: 'Avg Order Value', value: <PriceTag amount={money(summary?.avg_order_value || 0)} className="text-2xl font-bold text-ink" />, icon: DollarSign, bg: 'bg-turmeric-light', color: 'text-turmeric' },
          { label: 'Paid Revenue', value: <PriceTag amount={money(summary?.paid_revenue || 0)} className="text-2xl font-bold text-ink" />, icon: DollarSign, bg: 'bg-forest-light', color: 'text-forest' },
          { label: 'Reviews', value: <p className="text-2xl font-bold text-ink mt-1">{summary?.reviews || 0}</p>, icon: Star, bg: 'bg-crimson-light', color: 'text-crimson' },
        ].map((stat) => (
          <div key={stat.label} className="bg-paper p-5 rounded-2xl border border-border shadow-card">
            <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center mb-4`}>
              <stat.icon size={20} className={stat.color} />
            </div>
            <p className="text-sm text-ink-soft font-medium">{stat.label}</p>
            {stat.value}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_1fr] gap-6">
        <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink mb-4">Orders by Hour</h2>
          <div className="h-[320px]">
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

        <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink mb-4 flex items-center gap-2"><Users size={17} /> Traffic</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-paper-dark p-4">
              <p className="text-xs font-semibold text-ink-soft">Customers</p>
              <p className="text-2xl font-bold text-ink mt-1">{summary?.customers || 0}</p>
            </div>
            <div className="rounded-xl bg-paper-dark p-4">
              <p className="text-xs font-semibold text-ink-soft">Reviews</p>
              <p className="text-2xl font-bold text-ink mt-1">{summary?.reviews || 0}</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
