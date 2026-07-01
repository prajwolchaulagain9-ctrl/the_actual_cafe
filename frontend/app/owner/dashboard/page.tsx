'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, DollarSign, Loader2, Package, Receipt, Star, TrendingUp, Users } from 'lucide-react';
import { PriceTag } from '@/components/shared';
import {
  getDailyTrend,
  getHourlyHeatmap,
  getItemReport,
  getPaymentReport,
  getReportSummary,
  getReviewStats,
  type DailyTrendRow,
  type HourlyReportRow,
  type ItemReportRow,
  type PaymentReportRow,
  type ReportSummary,
  type ReviewStats,
} from '@/lib/services/reportService';

function money(value: number | string): number {
  return Number(value || 0);
}

const formatDay = (day: string) => {
  const d = new Date(day);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

const STAR_COLORS = ['', '#EF4444', '#F97316', '#F59E0B', '#84CC16', '#22C55E'];

export default function OwnerDashboardPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [payments, setPayments] = useState<PaymentReportRow[]>([]);
  const [items, setItems] = useState<ItemReportRow[]>([]);
  const [hourly, setHourly] = useState<HourlyReportRow[]>([]);
  const [dailyTrend, setDailyTrend] = useState<DailyTrendRow[]>([]);
  const [reviewStats, setReviewStats] = useState<ReviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getReportSummary(),
      getPaymentReport(),
      getItemReport(),
      getHourlyHeatmap(),
      getDailyTrend(30),
      getReviewStats().catch(() => null),
    ])
      .then(([summaryRow, paymentRows, itemRows, hourlyRows, dtRows, rs]) => {
        setSummary(summaryRow);
        setPayments(paymentRows);
        setItems(itemRows);
        setHourly(hourlyRows);
        setDailyTrend(dtRows);
        setReviewStats(rs);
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

  const dailyChartRows = useMemo(
    () => dailyTrend.map((row) => ({ day: formatDay(row.day), revenue: row.revenue, orders: row.orders })),
    [dailyTrend]
  );

  const topItems = [...items].sort((a, b) => money(b.total) - money(a.total)).slice(0, 8);

  const ratingData = useMemo(() => {
    if (!reviewStats) return [];
    return [5, 4, 3, 2, 1].map((star) => ({
      star: `${star}★`,
      count: reviewStats.distribution[star] ?? 0,
      color: STAR_COLORS[star],
    }));
  }, [reviewStats]);

  const totalRevenue30d = dailyTrend.reduce((s, r) => s + r.revenue, 0);
  const totalOrders30d = dailyTrend.reduce((s, r) => s + r.orders, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-soft">
        <Loader2 size={24} className="animate-spin text-saffron mr-2" /> Loading business insights...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto pb-20 font-jakarta">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-ink font-fraunces">Cafe Dashboard</h1>
        <p className="text-sm text-ink-soft mt-1">Live revenue, orders, traffic, payments, and menu performance.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: 'Revenue', value: <PriceTag amount={money(summary?.revenue || 0)} className="text-xl font-bold text-ink" />, icon: DollarSign, bg: 'bg-saffron/10', color: 'text-saffron', border: 'border-l-saffron' },
          { label: 'Orders', value: <p className="text-xl font-bold text-ink mt-1">{summary?.orders || 0}</p>, icon: Receipt, bg: 'bg-turmeric/10', color: 'text-turmeric', border: 'border-l-turmeric' },
          { label: 'Avg Order Value', value: <PriceTag amount={money(summary?.avg_order_value || 0)} className="text-xl font-bold text-ink" />, icon: Package, bg: 'bg-forest/10', color: 'text-forest', border: 'border-l-forest' },
          { label: 'Peak Orders/hr', value: <p className="text-xl font-bold text-ink mt-1">{Math.max(0, ...hourly.map((row) => row.orders))}</p>, icon: Users, bg: 'bg-crimson/10', color: 'text-crimson', border: 'border-l-crimson' },
        ].map((stat) => (
          <div key={stat.label} className={`bg-paper border border-border border-l-4 ${stat.border} rounded-2xl p-5 shadow-card hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200`}>
            <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center mb-4`}>
              <stat.icon size={20} className={stat.color} />
            </div>
            <p className="text-sm text-ink-soft font-medium">{stat.label}</p>
            {stat.value}
          </div>
        ))}
      </div>

      {/* 30-Day Trend */}
      <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-ink flex items-center gap-2">
              <TrendingUp size={17} className="text-saffron" /> 30-Day Revenue Trend
            </h2>
            <p className="text-xs text-ink-soft mt-0.5">Daily revenue over the last month</p>
          </div>
          <div className="flex gap-4 text-xs text-ink-soft">
            <span>Total: <strong className="text-ink">Rs {totalRevenue30d.toLocaleString()}</strong></span>
            <span>Orders: <strong className="text-ink">{totalOrders30d}</strong></span>
          </div>
        </div>
        {dailyChartRows.length > 0 ? (
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyChartRows} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="ownerRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D97706" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#D97706" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="day" tick={{ fill: '#6B7280', fontSize: 11 }} interval={4} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v) => [`Rs ${Number(v).toLocaleString()}`, 'Revenue']} />
                <Area type="monotone" dataKey="revenue" stroke="#D97706" strokeWidth={2.5} fill="url(#ownerRevGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[240px] flex items-center justify-center text-ink-soft text-sm">No data for last 30 days</div>
        )}
      </section>

      {/* Hourly + Payment Mix */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink mb-4 flex items-center gap-2"><Clock size={17} /> Customer Traffic by Hour</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={hourlyRows} margin={{ top: 8, right: 12, left: -12, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="hour" tick={{ fill: '#6B7280', fontSize: 11 }} interval={3} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="orders" stroke="#D97706" strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink mb-4">Payment Mix</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paymentChartRows} margin={{ top: 8, right: 8, left: -12, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fill: '#6B7280', fontSize: 12 }} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} tickFormatter={(v) => `Rs ${v}`} />
                <Tooltip formatter={(v) => [`Rs ${Number(v).toLocaleString()}`, 'Total']} />
                <Bar dataKey="total" fill="#D97706" radius={[6, 6, 0, 0]} maxBarSize={54} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Top Items + Review Stats */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Top Menu Revenue */}
        <section className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
          <div className="p-5 border-b border-border">
            <h2 className="text-base font-bold text-ink">Top Menu Revenue</h2>
            <p className="text-sm text-ink-soft mt-0.5">Best-selling items for your cafe</p>
          </div>
          <div className="divide-y divide-border">
            {topItems.length ? topItems.map((item, index) => {
              const maxTotal = money(topItems[0].total);
              const pct = maxTotal > 0 ? Math.round((money(item.total) / maxTotal) * 100) : 0;
              return (
                <div key={item.menu_item_id} className="p-4 flex items-center justify-between gap-4 hover:bg-paper-dark/40 transition-colors">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink truncate">#{index + 1} {item.name_en}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 h-1.5 bg-paper-dark rounded-full overflow-hidden max-w-28">
                        <div className="h-full bg-saffron rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="text-xs text-ink-soft shrink-0">{item.quantity} sold</p>
                    </div>
                  </div>
                  <PriceTag amount={money(item.total)} size="sm" />
                </div>
              );
            }) : (
              <div className="p-6 text-sm text-ink-soft">No menu sales recorded yet.</div>
            )}
          </div>
        </section>

        {/* Review Rating Distribution */}
        <section className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
          <div className="p-5 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-ink flex items-center gap-2">
                  <Star size={16} className="text-saffron" /> Customer Reviews
                </h2>
                <p className="text-sm text-ink-soft mt-0.5">Rating distribution</p>
              </div>
              {reviewStats && reviewStats.total > 0 && (
                <div className="text-right">
                  <p className="text-2xl font-bold text-ink">{reviewStats.avg_rating.toFixed(1)}</p>
                  <p className="text-xs text-ink-soft">{reviewStats.total} reviews</p>
                </div>
              )}
            </div>
          </div>
          <div className="p-5">
            {reviewStats && reviewStats.total > 0 ? (
              <div className="space-y-3">
                {ratingData.map(({ star, count, color }) => {
                  const pct = reviewStats.total > 0 ? Math.round((count / reviewStats.total) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-ink w-6 shrink-0 text-right">{star}</span>
                      <div className="flex-1 h-2.5 bg-paper-dark rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: color }}
                        />
                      </div>
                      <span className="text-xs text-ink-soft w-8 shrink-0">{count}</span>
                    </div>
                  );
                })}
                <div className="pt-3 flex items-center gap-2">
                  {[5, 4, 3, 2, 1].map((s) => (
                    <Star
                      key={s}
                      size={18}
                      fill={s <= Math.round(reviewStats.avg_rating) ? '#F59E0B' : 'none'}
                      stroke={s <= Math.round(reviewStats.avg_rating) ? '#F59E0B' : '#D1D5DB'}
                    />
                  ))}
                  <span className="text-sm text-ink-soft ml-1">{reviewStats.avg_rating.toFixed(1)} avg rating</span>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center">
                <Star size={28} className="mx-auto mb-2 text-ink-soft/30" />
                <p className="text-sm text-ink-soft">No reviews yet</p>
                <p className="text-xs text-ink-soft/70 mt-1">Customer ratings will appear here</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
