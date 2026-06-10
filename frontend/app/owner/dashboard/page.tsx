'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Clock, DollarSign, Loader2, Package, Receipt, Users } from 'lucide-react';
import { PriceTag } from '@/components/shared';
import { getHourlyHeatmap, getItemReport, getPaymentReport, getReportSummary, type HourlyReportRow, type ItemReportRow, type PaymentReportRow, type ReportSummary } from '@/lib/services/reportService';

function money(value: number | string): number {
  return Number(value || 0);
}

export default function OwnerDashboardPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [payments, setPayments] = useState<PaymentReportRow[]>([]);
  const [items, setItems] = useState<ItemReportRow[]>([]);
  const [hourly, setHourly] = useState<HourlyReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getReportSummary(), getPaymentReport(), getItemReport(), getHourlyHeatmap()])
      .then(([summaryRow, paymentRows, itemRows, hourlyRows]) => {
        setSummary(summaryRow);
        setPayments(paymentRows);
        setItems(itemRows);
        setHourly(hourlyRows);
      })
      .finally(() => setLoading(false));
  }, []);

  const paymentChartRows = payments.map((row) => ({
    name: row.payment_method ? row.payment_method.replace('_', ' ') : 'Unpaid',
    total: money(row.total),
  }));
  const hourlyRows = useMemo(() => {
    const map = new Map(hourly.map((row) => [row.hour, row.orders]));
    return Array.from({ length: 24 }, (_, hour) => ({ hour: `${hour}:00`, orders: map.get(hour) || 0 }));
  }, [hourly]);
  const topItems = [...items].sort((a, b) => money(b.total) - money(a.total)).slice(0, 6);

  if (loading) {
    return (
      <div className="min-h-screen p-8 flex items-center justify-center text-ink-soft">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading business insights...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 w-full max-w-7xl mx-auto pb-20">
      <div>
        <h1 className="text-2xl font-bold text-ink mb-1">Cafe Owner Dashboard</h1>
        <p className="text-ink-soft text-sm">Live cafe-scoped revenue, orders, traffic, payments, and menu performance.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-lg border border-border shadow-card">
          <DollarSign className="text-forest mb-4" size={24} />
          <p className="text-sm text-ink-soft font-semibold">Revenue</p>
          <PriceTag amount={money(summary?.revenue || 0)} className="text-3xl font-bold text-ink" />
        </div>
        <div className="bg-white p-5 rounded-lg border border-border shadow-card">
          <Receipt className="text-saffron mb-4" size={24} />
          <p className="text-sm text-ink-soft font-semibold">Orders</p>
          <p className="text-3xl font-bold text-ink mt-1">{summary?.orders || 0}</p>
        </div>
        <div className="bg-white p-5 rounded-lg border border-border shadow-card">
          <Package className="text-turmeric mb-4" size={24} />
          <p className="text-sm text-ink-soft font-semibold">Avg Order Value</p>
          <PriceTag amount={money(summary?.avg_order_value || 0)} className="text-3xl font-bold text-ink" />
        </div>
        <div className="bg-white p-5 rounded-lg border border-border shadow-card">
          <Users className="text-crimson mb-4" size={24} />
          <p className="text-sm text-ink-soft font-semibold">Traffic Peaks</p>
          <p className="text-3xl font-bold text-ink mt-1">{Math.max(0, ...hourly.map((row) => row.orders))}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-border rounded-lg p-5 shadow-card">
          <h2 className="text-lg font-bold text-ink mb-4 flex items-center gap-2"><Clock size={19} /> Customer Traffic by Hour</h2>
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={hourlyRows} margin={{ top: 8, right: 12, left: -12, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="hour" tick={{ fill: '#6B7280', fontSize: 11 }} interval={3} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="orders" stroke="#1A6B4A" strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-border rounded-lg p-5 shadow-card">
          <h2 className="text-lg font-bold text-ink mb-4">Payment Mix</h2>
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paymentChartRows} margin={{ top: 8, right: 8, left: -12, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fill: '#6B7280', fontSize: 12 }} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} tickFormatter={(value) => `Rs ${value}`} />
                <Tooltip formatter={(value) => [`Rs ${Number(value).toLocaleString()}`, 'Total']} />
                <Bar dataKey="total" fill="#D97706" radius={[6, 6, 0, 0]} maxBarSize={54} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="bg-white border border-border rounded-lg shadow-card overflow-hidden">
        <div className="p-5 border-b border-border">
          <h2 className="text-lg font-bold text-ink">Top Menu Revenue</h2>
          <p className="text-sm text-ink-soft mt-1">Best-selling items for your cafe.</p>
        </div>
        <div className="divide-y divide-border">
          {topItems.length ? topItems.map((item, index) => (
            <div key={item.menu_item_id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-semibold text-ink truncate">#{index + 1} {item.name_en}</p>
                {item.name_ne && <p className="text-xs text-ink-soft truncate">{item.name_ne}</p>}
                <p className="text-xs text-ink-soft">{item.quantity} items sold</p>
              </div>
              <PriceTag amount={money(item.total)} size="sm" />
            </div>
          )) : (
            <div className="p-6 text-sm text-ink-soft">No menu sales have been recorded yet.</div>
          )}
        </div>
      </section>
    </div>
  );
}
