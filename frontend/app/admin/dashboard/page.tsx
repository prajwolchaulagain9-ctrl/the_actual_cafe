'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Building2,
  DollarSign,
  EyeOff,
  Loader2,
  Package,
  Star,
  TrendingUp,
  Users,
  UserCog,
} from 'lucide-react';
import { PriceTag } from '@/components/shared';
import {
  getDailyTrend,
  getHourlyHeatmap,
  getItemReport,
  getPlatformSummary,
  getStaffReport,
  type DailyTrendRow,
  type HourlyReportRow,
  type ItemReportRow,
  type PlatformSummary,
  type StaffReportRow,
} from '@/lib/services/reportService';

function money(value: number | string): number {
  return Number(value || 0);
}

const formatDay = (day: string) => {
  const d = new Date(day);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

export default function DashboardPage() {
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [hourly, setHourly] = useState<HourlyReportRow[]>([]);
  const [items, setItems] = useState<ItemReportRow[]>([]);
  const [staffRows, setStaffRows] = useState<StaffReportRow[]>([]);
  const [dailyTrend, setDailyTrend] = useState<DailyTrendRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    Promise.all([
      getPlatformSummary(),
      getHourlyHeatmap().catch(() => []),
      getItemReport().catch(() => []),
      getStaffReport().catch(() => []),
      getDailyTrend(30).catch(() => []),
    ])
      .then(([s, h, i, st, dt]) => {
        setSummary(s);
        setHourly(h);
        setItems(i);
        setStaffRows(st);
        setDailyTrend(dt);
      })
      .catch((err) => {
        if (err?.response?.status === 403) setAccessDenied(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const hourlyChartData = useMemo(() =>
    hourly.map((row) => ({ name: `${row.hour}:00`, orders: row.orders })),
    [hourly]
  );

  const dailyChartData = useMemo(() =>
    dailyTrend.map((row) => ({ day: formatDay(row.day), revenue: row.revenue, orders: row.orders })),
    [dailyTrend]
  );

  const topItems = useMemo(() =>
    [...items].sort((a, b) => money(b.total) - money(a.total)).slice(0, 8),
    [items]
  );

  const staffWithNames = useMemo(() =>
    staffRows.filter((s) => s.orders > 0).slice(0, 8),
    [staffRows]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-soft">
        <Loader2 size={24} className="animate-spin text-forest mr-2" /> Loading dashboard...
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
          You don&apos;t have permission to view analytics. Ask the cafe owner to enable access for your account.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 w-full max-w-7xl mx-auto pb-20 font-jakarta">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Admin Dashboard</h1>
          <p className="text-sm text-ink-soft mt-1">Cafe performance, revenue, and operations.</p>
        </div>
        <a
          href="/admin/cafes"
          className="h-10 px-4 rounded-xl bg-forest text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-forest/90 transition-colors self-start md:self-auto"
        >
          <Building2 size={16} /> Edit cafe profile
        </a>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
        {[
          { label: 'Total Revenue', value: <PriceTag amount={money(summary?.total_revenue || 0)} className="text-xl font-bold text-ink" />, icon: DollarSign, bg: 'bg-forest/10', color: 'text-forest', border: 'border-l-forest' },
          { label: 'Total Orders', value: <p className="text-xl font-bold text-ink mt-1">{(summary?.total_orders || 0).toLocaleString()}</p>, icon: Package, bg: 'bg-saffron/10', color: 'text-saffron', border: 'border-l-saffron' },
          { label: 'Avg Order', value: <PriceTag amount={money(summary?.avg_order_value || 0)} className="text-xl font-bold text-ink" />, icon: TrendingUp, bg: 'bg-turmeric/10', color: 'text-turmeric', border: 'border-l-turmeric' },
          { label: 'Paid Revenue', value: <PriceTag amount={money(summary?.paid_revenue || 0)} className="text-xl font-bold text-ink" />, icon: DollarSign, bg: 'bg-forest/10', color: 'text-forest', border: 'border-l-forest' },
          { label: 'Reviews', value: <p className="text-xl font-bold text-ink mt-1">{summary?.reviews || 0}</p>, icon: Star, bg: 'bg-crimson/10', color: 'text-crimson', border: 'border-l-crimson' },
        ].map((stat) => (
          <div key={stat.label} className={`bg-paper p-4 rounded-2xl border border-border border-l-4 ${stat.border} shadow-card hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200`}>
            <div className={`w-9 h-9 rounded-xl ${stat.bg} flex items-center justify-center mb-3`}>
              <stat.icon size={17} className={stat.color} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">{stat.label}</p>
            <div>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* 30-Day Revenue Trend */}
        <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink mb-1">Revenue Trend</h2>
          <p className="text-xs text-ink-soft mb-4">Daily revenue — last 30 days</p>
          {dailyChartData.length > 0 ? (
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyChartData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="day" tick={{ fill: '#6B7280', fontSize: 11 }} interval={4} />
                  <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                  <Tooltip formatter={(v) => [`Rs ${Number(v).toLocaleString()}`, 'Revenue']} />
                  <Area type="monotone" dataKey="revenue" stroke="#10B981" strokeWidth={2.5} fill="url(#adminRevGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[240px] flex items-center justify-center text-ink-soft text-sm">No data for last 30 days</div>
          )}
        </section>

        {/* Hourly Orders */}
        <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink mb-1">Orders by Hour</h2>
          <p className="text-xs text-ink-soft mb-4">Peak hours across all orders</p>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyChartData} margin={{ top: 4, right: 4, left: -16, bottom: 36 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" angle={-35} textAnchor="end" interval={0} tick={{ fill: '#6B7280', fontSize: 11 }} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} allowDecimals={false} />
                <Tooltip formatter={(value) => [`${value}`, 'Orders']} />
                <Bar dataKey="orders" fill="#92400E" radius={[5, 5, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Traffic + Staff Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Customer Traffic */}
        <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink mb-4 flex items-center gap-2">
            <Users size={17} /> Traffic Overview
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-paper-dark p-4">
              <p className="text-xs font-semibold text-ink-soft">Customers</p>
              <p className="text-2xl font-bold text-ink mt-1">{(summary?.customers || 0).toLocaleString()}</p>
            </div>
            <div className="rounded-xl bg-paper-dark p-4">
              <p className="text-xs font-semibold text-ink-soft">Reviews</p>
              <p className="text-2xl font-bold text-ink mt-1">{summary?.reviews || 0}</p>
            </div>
            <div className="rounded-xl bg-paper-dark p-4 col-span-2">
              <p className="text-xs font-semibold text-ink-soft">Avg Order Value</p>
              <PriceTag amount={money(summary?.avg_order_value || 0)} className="text-2xl font-bold text-ink mt-1" />
            </div>
          </div>
        </section>

        {/* Staff Performance */}
        <section className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
          <div className="p-5 border-b border-border flex items-center gap-2">
            <UserCog size={16} className="text-forest" />
            <div>
              <h2 className="text-base font-bold text-ink">Staff Performance</h2>
              <p className="text-xs text-ink-soft mt-0.5">Orders and revenue by team member</p>
            </div>
          </div>
          {staffWithNames.length > 0 ? (
            <div className="divide-y divide-border">
              {staffWithNames.map((s, idx) => (
                <div key={s.waiter_id ?? idx} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-forest/10 flex items-center justify-center shrink-0">
                      <span className="text-forest text-xs font-bold">
                        {(s.name ?? 'U').charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink text-sm truncate">{s.name ?? 'Unknown Staff'}</p>
                      <p className="text-xs text-ink-soft">{s.orders} order{s.orders !== 1 ? 's' : ''}</p>
                    </div>
                  </div>
                  <PriceTag amount={money(s.total)} size="sm" />
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-sm text-ink-soft">No staff order data recorded yet.</div>
          )}
        </section>
      </div>

      {/* Top Menu Items */}
      <section className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
        <div className="p-5 border-b border-border">
          <h2 className="text-base font-bold text-ink">Top Menu Items</h2>
          <p className="text-sm text-ink-soft mt-0.5">Best-selling items by revenue</p>
        </div>
        {topItems.length > 0 ? (
          <div className="divide-y divide-border">
            {topItems.map((item, index) => {
              const maxTotal = money(topItems[0].total);
              const pct = maxTotal > 0 ? Math.round((money(item.total) / maxTotal) * 100) : 0;
              return (
                <div key={item.menu_item_id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-paper-dark/40 transition-colors">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="text-xs font-bold text-ink-soft/60 w-5 shrink-0">#{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink truncate">{item.name_en}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-1.5 bg-paper-dark rounded-full overflow-hidden max-w-32">
                          <div className="h-full bg-forest rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-xs text-ink-soft shrink-0">{item.quantity} sold</p>
                      </div>
                    </div>
                  </div>
                  <PriceTag amount={money(item.total)} size="sm" />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-sm text-ink-soft">No menu sales recorded yet.</div>
        )}
      </section>
    </div>
  );
}
