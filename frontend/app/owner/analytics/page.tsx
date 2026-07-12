'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import FeatureGate from '@/components/shared/FeatureGate';
import LoadError from '@/components/shared/LoadError';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Activity, BarChart3, Calendar, ChefHat, Clock, DollarSign,
  Loader2, Package, RefreshCw, Star, TrendingUp,
} from 'lucide-react';
import { PriceTag } from '@/components/shared';
import {
  getDailyTrend, getHourlyHeatmap, getItemReport, getPaymentReport,
  getReportSummary, getReviewStats, getStaffReport,
  type DailyTrendRow, type HourlyReportRow, type ItemReportRow,
  type PaymentReportRow, type ReportSummary, type ReviewStats,
  type StaffReportRow,
  exportReport,
} from '@/lib/services/reportService';
import { fetchAllItems, fetchCategories, type MenuItem, type Category } from '@/lib/services/menuService';
import { downloadTextFile, printHtmlDocument } from '@/lib/export';

// ─── helpers ────────────────────────────────────────────────────────────────

function money(v: number | string): number { return Number(v || 0); }

const PAYMENT_COLORS: Record<string, string> = {
  cash: '#D97706',
  esewa: '#10B981',
  bank: '#3B82F6',
  khalti: '#8B5CF6',
};
const STAR_COLORS = ['', '#EF4444', '#F97316', '#F59E0B', '#84CC16', '#22C55E'];
const PIE_COLORS = ['#D97706', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#F97316'];
const DOW_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const RANGES = [
  { label: '7d', days: 7 },
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
  { label: '1y', days: 365 },
];

function formatDay(day: string, days: number) {
  const d = new Date(day);
  if (days <= 30) return `${d.getMonth() + 1}/${d.getDate()}`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Fill sparse daily trend so chart has all days in range
function fillDailyTrend(rows: DailyTrendRow[], days: number): DailyTrendRow[] {
  const map = new Map(rows.map((r) => [r.day, r]));
  const result: DailyTrendRow[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    result.push(map.get(key) ?? { day: key, orders: 0, revenue: 0 });
  }
  return result;
}

// Hourly chart — fill 0-23
function buildHourlyChart(rows: HourlyReportRow[]) {
  const map = new Map(rows.map((r) => [r.hour, r.orders]));
  return Array.from({ length: 24 }, (_, h) => ({
    hour: `${h.toString().padStart(2, '0')}:00`,
    orders: map.get(h) ?? 0,
  }));
}

// ─── Section card ────────────────────────────────────────────────────────────

function Section({ title, sub, icon: Icon, children }: {
  title: string; sub?: string; icon: React.ElementType; children: React.ReactNode;
}) {
  return (
    <section className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border">
        <h2 className="text-base font-bold text-ink flex items-center gap-2">
          <Icon size={16} className="text-saffron" /> {title}
        </h2>
        {sub && <p className="text-xs text-ink-soft mt-0.5">{sub}</p>}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

function AnalyticsContent() {
  const [rangeDays, setRangeDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [prevSummary, setPrevSummary] = useState<ReportSummary | null>(null);
  const [dailyRaw, setDailyRaw] = useState<DailyTrendRow[]>([]);
  const [payments, setPayments] = useState<PaymentReportRow[]>([]);
  const [items, setItems] = useState<ItemReportRow[]>([]);
  const [hourly, setHourly] = useState<HourlyReportRow[]>([]);
  const [staff, setStaff] = useState<StaffReportRow[]>([]);
  const [reviewStats, setReviewStats] = useState<ReviewStats | null>(null);
  const [prevItems, setPrevItems] = useState<ItemReportRow[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const load = useCallback(async (days: number) => {
    setLoading(true);
    const now = new Date();
    const fromDate = new Date(now); fromDate.setDate(now.getDate() - days);
    const previousTo = new Date(fromDate.getTime() - 1);
    const prevFrom = new Date(fromDate); prevFrom.setDate(fromDate.getDate() - days);
    const currentWindow = { date_from: fromDate.toISOString(), date_to: now.toISOString() };
    const previousWindow = { date_from: prevFrom.toISOString(), date_to: previousTo.toISOString() };

    try {
      const [sum, prevSum, daily, pays, itms, prevItms, hourlyData, staffData, reviews, menuItms, cats] = await Promise.all([
        getReportSummary(currentWindow),
        getReportSummary(previousWindow),
        getDailyTrend(days, currentWindow),
        getPaymentReport(currentWindow),
        getItemReport(currentWindow),
        getItemReport(previousWindow),
        getHourlyHeatmap(currentWindow),
        getStaffReport(currentWindow),
        getReviewStats(currentWindow).catch(() => null),
        fetchAllItems().catch(() => [] as MenuItem[]),
        fetchCategories().catch(() => [] as Category[]),
      ]);
      setSummary(sum);
      setPrevSummary(prevSum);
      setDailyRaw(daily);
      setPayments(pays);
      setItems(itms);
      setPrevItems(prevItms);
      setHourly(hourlyData);
      setStaff(staffData);
      setReviewStats(reviews);
      setMenuItems(menuItms);
      setCategories(cats);
      setLoadError(null);
    } catch {
      setLoadError('Could not load analytics. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(rangeDays); }, [rangeDays, load]);

  // ── derived ──
  const dailyFilled = useMemo(() => fillDailyTrend(dailyRaw, rangeDays), [dailyRaw, rangeDays]);
  const dailyChartData = useMemo(() =>
    dailyFilled.map((r) => ({ day: formatDay(r.day, rangeDays), revenue: r.revenue, orders: r.orders })),
    [dailyFilled, rangeDays]);

  const hourlyData = useMemo(() => buildHourlyChart(hourly), [hourly]);
  const peakHour = useMemo(() => hourlyData.reduce((best, cur) => cur.orders > best.orders ? cur : best, { hour: '—', orders: 0 }), [hourlyData]);

  const topItems = useMemo(() => [...items].sort((a, b) => money(b.total) - money(a.total)).slice(0, 10), [items]);
  const maxItemTotal = topItems[0] ? money(topItems[0].total) : 1;

  const paymentChartData = useMemo(() =>
    payments.map((p) => ({
      name: p.payment_method ? p.payment_method.charAt(0).toUpperCase() + p.payment_method.slice(1) : 'Unpaid',
      total: money(p.total),
      orders: p.orders,
      method: p.payment_method ?? '',
    })),
    [payments]);

  const ratingData = useMemo(() => {
    if (!reviewStats) return [];
    return [5, 4, 3, 2, 1].map((s) => ({
      star: s,
      label: `${s}★`,
      count: reviewStats.distribution[s] ?? 0,
      color: STAR_COLORS[s],
    }));
  }, [reviewStats]);

  const totalRevenue = money(summary?.revenue ?? 0);
  const prevRevenue = money(prevSummary?.revenue ?? 0);
  const totalOrders = summary?.orders ?? 0;
  const prevOrders = prevSummary?.orders ?? 0;
  const avgOrder = money(summary?.avg_order_value ?? 0);
  const prevAvgOrder = money(prevSummary?.avg_order_value ?? 0);
  const totalItemsSold = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const prevItemsSold = useMemo(() => prevItems.reduce((s, i) => s + i.quantity, 0), [prevItems]);

  const dowData = useMemo(() => {
    const buckets = DOW_LABELS.map((day) => ({ day, orders: 0 }));
    dailyFilled.forEach((r) => { buckets[new Date(r.day).getDay()].orders += r.orders; });
    return buckets;
  }, [dailyFilled]);

  const categoryRevenue = useMemo(() => {
    if (!menuItems.length || !categories.length) return [];
    const catMap = new Map(categories.map((c) => [c.id, c.name_en]));
    const itemCatMap = new Map(menuItems.map((m) => [m.id, m.category_id]));
    const buckets = new Map<string, { name: string; total: number }>();
    items.forEach((row) => {
      const catId = itemCatMap.get(row.menu_item_id) ?? '__other__';
      const catName = catMap.get(catId) ?? 'Other';
      const existing = buckets.get(catId);
      if (existing) { existing.total += money(row.total); }
      else { buckets.set(catId, { name: catName, total: money(row.total) }); }
    });
    return Array.from(buckets.values()).sort((a, b) => b.total - a.total);
  }, [items, menuItems, categories]);

  function delta(current: number, prev: number): string | null {
    if (prev === 0) return current > 0 ? '+100%' : null;
    const pct = Math.round(((current - prev) / prev) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}%`;
  }

  function deltaClass(current: number, prev: number): string {
    if (prev === 0 || current === prev) return 'text-ink-soft';
    return current > prev ? 'text-forest' : 'text-crimson';
  }

  async function handleExport(format: 'csv' | 'pdf') {
    try {
      const now = new Date();
      const fromDate = new Date(now);
      fromDate.setDate(now.getDate() - rangeDays);
      const payload = await exportReport('summary', format, { date_from: fromDate.toISOString(), date_to: now.toISOString() });
      if (format === 'pdf') {
        printHtmlDocument('Analytics Summary', `<h1>Analytics Summary</h1><p class="meta">Last ${rangeDays} days</p><pre>${payload.content}</pre>`);
        return;
      }
      downloadTextFile(payload.filename, payload.content, payload.content_type);
    } catch {
      setLoadError('Could not export the report. Please try again.');
    }
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto pb-20 font-jakarta">

      {/* Header + Range selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-saffron/10 flex items-center justify-center">
            <BarChart3 size={20} className="text-saffron" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-ink font-fraunces">Analytics</h1>
            <p className="text-sm text-ink-soft">Deep-dive into your cafe&apos;s performance</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Range pills */}
          <div className="flex gap-1 bg-paper-dark border border-border rounded-xl p-1">
            {RANGES.map((r) => (
              <button
                key={r.days}
                onClick={() => setRangeDays(r.days)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${rangeDays === r.days ? 'bg-saffron text-white shadow-sm' : 'text-ink-soft hover:text-ink'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button onClick={() => handleExport('csv')} className="h-9 px-3 rounded-xl border border-border text-xs font-bold text-ink hover:bg-paper-dark transition-colors">Export CSV</button>
          <button onClick={() => handleExport('pdf')} className="h-9 px-3 rounded-xl border border-border text-xs font-bold text-ink hover:bg-paper-dark transition-colors">Print / PDF</button>
          <button
            onClick={() => load(rangeDays)}
            disabled={loading}
            className="h-9 w-9 rounded-xl border border-border flex items-center justify-center text-ink-soft hover:bg-paper-dark disabled:opacity-60 transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex items-center justify-center text-ink-soft gap-2">
          <Loader2 size={22} className="animate-spin text-saffron" /> Loading analytics…
        </div>
      ) : loadError && !summary ? (
        <LoadError message={loadError} onRetry={() => load(rangeDays)} />
      ) : (
        <>
          {/* KPI Cards with period comparison */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                label: 'Revenue', value: <PriceTag amount={totalRevenue} className="text-2xl font-bold text-ink" />,
                icon: DollarSign, bg: 'bg-saffron/10', color: 'text-saffron', border: 'border-l-saffron',
                d: delta(totalRevenue, prevRevenue), dc: deltaClass(totalRevenue, prevRevenue),
                sub: 'vs previous period',
              },
              {
                label: 'Orders', value: <p className="text-2xl font-bold text-ink">{totalOrders.toLocaleString()}</p>,
                icon: Package, bg: 'bg-turmeric/10', color: 'text-turmeric', border: 'border-l-turmeric',
                d: delta(totalOrders, prevOrders), dc: deltaClass(totalOrders, prevOrders),
                sub: 'vs previous period',
              },
              {
                label: 'Avg Order Value', value: <PriceTag amount={avgOrder} className="text-2xl font-bold text-ink" />,
                icon: TrendingUp, bg: 'bg-forest/10', color: 'text-forest', border: 'border-l-forest',
                d: delta(avgOrder, prevAvgOrder), dc: deltaClass(avgOrder, prevAvgOrder),
                sub: 'vs previous period',
              },
              {
                label: 'Items Sold', value: <p className="text-2xl font-bold text-ink">{totalItemsSold.toLocaleString()}</p>,
                icon: Package, bg: 'bg-crimson/10', color: 'text-crimson', border: 'border-l-crimson',
                d: delta(totalItemsSold, prevItemsSold), dc: deltaClass(totalItemsSold, prevItemsSold),
                sub: 'vs previous period',
              },
            ].map((card) => (
              <div key={card.label}
                className={`bg-paper border border-border border-l-4 ${card.border} rounded-2xl p-5 shadow-card hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200`}>
                <div className={`w-10 h-10 rounded-xl ${card.bg} flex items-center justify-center mb-4`}>
                  <card.icon size={18} className={card.color} />
                </div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">{card.label}</p>
                {card.value}
                {card.d && (
                  <p className={`text-xs mt-1 font-semibold ${card.dc}`}>{card.d} {card.sub}</p>
                )}
                {!card.d && <p className="text-xs text-ink-soft mt-1">{card.sub}</p>}
              </div>
            ))}
          </div>

          {/* Revenue + Orders Trend */}
          <Section title="Revenue & Orders Trend" sub={`Last ${rangeDays} days`} icon={Activity}>
            {dailyChartData.length > 0 ? (
              <div className="space-y-6">
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dailyChartData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="anlRevGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#D97706" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#D97706" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="day" tick={{ fill: '#9CA3AF', fontSize: 11 }} interval={rangeDays <= 7 ? 0 : Math.floor(rangeDays / 6)} />
                      <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={(v) => v >= 1000 ? `${Math.round(v / 1000)}k` : v} />
                      <Tooltip formatter={(v, n) => [n === 'revenue' ? `Rs ${Number(v).toLocaleString()}` : v, n === 'revenue' ? 'Revenue' : 'Orders']} />
                      <Area type="monotone" dataKey="revenue" stroke="#D97706" strokeWidth={2.5} fill="url(#anlRevGrad)" dot={false} name="revenue" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="h-[160px]">
                  <p className="text-xs font-bold text-ink-soft/60 uppercase tracking-widest mb-3">Daily Orders</p>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyChartData} margin={{ top: 2, right: 4, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="day" tick={{ fill: '#9CA3AF', fontSize: 11 }} interval={rangeDays <= 7 ? 0 : Math.floor(rangeDays / 6)} />
                      <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} allowDecimals={false} />
                      <Tooltip formatter={(v) => [v, 'Orders']} />
                      <Bar dataKey="orders" fill="#10B981" radius={[3, 3, 0, 0]} maxBarSize={24} name="orders" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-sm text-ink-soft">No order data in this period</div>
            )}
          </Section>

          {/* Hourly Traffic + Payment Mix */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            <Section title="Hourly Traffic Heatmap" sub={`Peak: ${peakHour.hour} (${peakHour.orders} orders)`} icon={Clock}>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyData} margin={{ top: 4, right: 4, left: -16, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="hour" tick={{ fill: '#9CA3AF', fontSize: 9 }} interval={2} angle={-30} textAnchor="end" />
                    <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} allowDecimals={false} />
                    <Tooltip formatter={(v) => [v, 'Orders']} />
                    <Bar dataKey="orders" radius={[3, 3, 0, 0]} maxBarSize={22}>
                      {hourlyData.map((entry, i) => (
                        <Cell key={i} fill={entry.orders === peakHour.orders && entry.orders > 0 ? '#D97706' : '#10B981'} fillOpacity={0.8} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span className="w-3 h-3 rounded-sm bg-saffron inline-block" />
                <span className="text-xs text-ink-soft">Peak hour</span>
                <span className="w-3 h-3 rounded-sm bg-forest inline-block ml-2" />
                <span className="text-xs text-ink-soft">Regular</span>
              </div>
            </Section>

            <Section title="Payment Mix" sub="Revenue by payment method in the selected period" icon={DollarSign}>
              {paymentChartData.length > 0 ? (
                <div className="flex flex-col md:flex-row items-start gap-5">
                  <div className="shrink-0 mx-auto md:mx-0">
                    <PieChart width={160} height={160}>
                      <Pie data={paymentChartData} dataKey="total" cx={75} cy={75} innerRadius={48} outerRadius={72} paddingAngle={3} stroke="none">
                        {paymentChartData.map((entry, i) => (
                          <Cell key={i} fill={PAYMENT_COLORS[entry.method] ?? PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => [`Rs ${Number(v).toLocaleString()}`, 'Revenue']} />
                    </PieChart>
                  </div>
                  <div className="flex-1 space-y-2.5 min-w-0">
                    {paymentChartData.map((entry, i) => {
                      const total = paymentChartData.reduce((s, e) => s + e.total, 0);
                      const pct = total > 0 ? Math.round((entry.total / total) * 100) : 0;
                      const fillColor = PAYMENT_COLORS[entry.method] ?? PIE_COLORS[i % PIE_COLORS.length];
                      return (
                        <div key={entry.name}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2 flex-wrap justify-end">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: fillColor }} />
                              <span className="text-sm font-semibold text-ink">{entry.name}</span>
                              <span className="text-xs text-ink-soft">{entry.orders} orders</span>
                            </div>
                            <PriceTag amount={entry.total} size="sm" />
                          </div>
                          <div className="h-1.5 rounded-full bg-paper-dark overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: fillColor }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-ink-soft">No payment data yet</div>
              )}
            </Section>
          </div>

          {/* Day-of-Week Breakdown */}
          <Section title="Busiest Days of the Week" sub="Total orders aggregated by day of week" icon={Calendar}>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dowData} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                  <XAxis type="number" tick={{ fill: '#9CA3AF', fontSize: 11 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="day" tick={{ fill: '#6B7280', fontSize: 12 }} width={32} />
                  <Tooltip formatter={(v) => [v, 'Orders']} />
                  <Bar dataKey="orders" fill="#8B5CF6" radius={[0, 3, 3, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>

          {/* Top Menu Items */}
          <Section title="Top Menu Items by Revenue" sub="Best-performing items in the selected period" icon={Package}>
            {topItems.length > 0 ? (
              <div className="space-y-3">
                {topItems.map((item, idx) => {
                  const pct = maxItemTotal > 0 ? Math.round((money(item.total) / maxItemTotal) * 100) : 0;
                  return (
                    <div key={item.menu_item_id} className="flex items-center gap-4">
                      <span className="text-xs font-bold text-ink-soft/50 w-5 shrink-0 text-right">#{idx + 1}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-sm font-semibold text-ink truncate">{item.name_en}</p>
                          <div className="flex items-center gap-3 shrink-0 ml-3">
                            <span className="text-xs text-ink-soft">{item.quantity} sold</span>
                            <PriceTag amount={money(item.total)} size="sm" />
                          </div>
                        </div>
                        <div className="h-2 rounded-full bg-paper-dark overflow-hidden">
                          <div className="h-full rounded-full bg-saffron transition-all duration-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-ink-soft">No menu sales recorded yet</div>
            )}
          </Section>

          {/* Revenue by Category */}
          {categoryRevenue.length > 0 && (
            <Section title="Revenue by Category" sub="Revenue split across menu categories" icon={Package}>
              <div className="flex flex-col md:flex-row items-start gap-5">
                <div className="shrink-0 mx-auto md:mx-0">
                  <PieChart width={160} height={160}>
                    <Pie data={categoryRevenue} dataKey="total" nameKey="name" cx={75} cy={75} innerRadius={48} outerRadius={72} paddingAngle={3} stroke="none">
                      {categoryRevenue.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => [`Rs ${Number(v).toLocaleString()}`, 'Revenue']} />
                  </PieChart>
                </div>
                <div className="flex-1 space-y-2.5 min-w-0">
                  {categoryRevenue.map((cat, i) => {
                    const totalCatRev = categoryRevenue.reduce((s, c) => s + c.total, 0);
                    const pct = totalCatRev > 0 ? Math.round((cat.total / totalCatRev) * 100) : 0;
                    const fillColor = PIE_COLORS[i % PIE_COLORS.length];
                    return (
                      <div key={cat.name}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: fillColor }} />
                            <span className="text-sm font-semibold text-ink">{cat.name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-ink-soft">{pct}%</span>
                            <PriceTag amount={cat.total} size="sm" />
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-paper-dark overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: fillColor }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Section>
          )}

          {/* Staff Performance + Reviews */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            {/* Staff */}
            <Section title="Staff Performance" sub="Orders handled by each waiter in the selected period" icon={ChefHat}>
              {staff.filter((s) => s.name).length > 0 ? (
                <div className="space-y-3">
                  {staff.filter((s) => s.name).slice(0, 8).map((member, idx) => {
                    const maxOrders = staff[0]?.orders ?? 1;
                    const pct = maxOrders > 0 ? Math.round((member.orders / maxOrders) * 100) : 0;
                    return (
                      <div key={member.waiter_id ?? idx} className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-saffron/15 flex items-center justify-center shrink-0">
                          <span className="text-saffron text-sm font-bold">{(member.name ?? '?').charAt(0).toUpperCase()}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-sm font-semibold text-ink truncate">{member.name ?? 'Unknown'}</p>
                            <div className="flex items-center gap-3 shrink-0 ml-3">
                              <span className="text-xs text-ink-soft">{member.orders} orders</span>
                              <PriceTag amount={money(member.total)} size="sm" />
                              <span className="text-xs text-ink-soft hidden sm:inline">avg Rs.{Math.round(member.orders > 0 ? money(member.total) / member.orders : 0).toLocaleString()}</span>
                            </div>
                          </div>
                          <div className="h-1.5 rounded-full bg-paper-dark overflow-hidden">
                            <div className="h-full rounded-full bg-forest transition-all duration-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-8 text-center">
                  <ChefHat size={28} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm text-ink-soft">No staff performance data yet</p>
                </div>
              )}
            </Section>

            {/* Reviews */}
            <Section title="Customer Reviews" sub="Rating distribution in the selected period" icon={Star}>
              {reviewStats && reviewStats.total > 0 ? (
                <div className="space-y-3">
                  {/* Avg rating hero */}
                  <div className="flex items-center gap-4 mb-5 p-4 rounded-xl bg-paper-dark">
                    <div className="text-center">
                      <p className="text-4xl font-bold text-ink font-fraunces">{reviewStats.avg_rating.toFixed(1)}</p>
                      <div className="flex items-center justify-center gap-0.5 mt-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} size={14}
                            fill={s <= Math.round(reviewStats.avg_rating) ? '#F59E0B' : 'none'}
                            stroke={s <= Math.round(reviewStats.avg_rating) ? '#F59E0B' : '#D1D5DB'}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="border-l border-border pl-4">
                      <p className="text-2xl font-bold text-ink">{reviewStats.total.toLocaleString()}</p>
                      <p className="text-xs text-ink-soft">Total reviews</p>
                    </div>
                  </div>
                  {ratingData.map(({ star, label, count, color }) => {
                    const pct = reviewStats.total > 0 ? Math.round((count / reviewStats.total) * 100) : 0;
                    return (
                      <div key={star} className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-ink w-6 shrink-0 text-right">{label}</span>
                        <div className="flex-1 h-3 rounded-full bg-paper-dark overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
                        </div>
                        <span className="text-xs text-ink-soft w-8 text-right shrink-0">{count}</span>
                        <span className="text-xs text-ink-soft/60 w-7 text-right shrink-0">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-8 text-center">
                  <Star size={28} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-semibold text-ink">No reviews yet</p>
                  <p className="text-xs text-ink-soft mt-1">Customer ratings will appear here</p>
                </div>
              )}
            </Section>
          </div>

          {/* Summary table */}
          <Section title="Period Summary" sub={`${RANGES.find((r) => r.days === rangeDays)?.label} snapshot`} icon={Calendar}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Revenue', value: <PriceTag amount={totalRevenue} className="text-lg font-bold text-ink" /> },
                { label: 'Total Orders', value: <p className="text-lg font-bold text-ink">{totalOrders.toLocaleString()}</p> },
                { label: 'Avg Order Value', value: <PriceTag amount={avgOrder} className="text-lg font-bold text-ink" /> },
                { label: 'Peak Hour', value: <p className="text-lg font-bold text-ink">{peakHour.hour}</p> },
                { label: 'Menu Items Sold', value: <p className="text-lg font-bold text-ink">{totalItemsSold.toLocaleString()}</p> },
                { label: 'Payment Methods', value: <p className="text-lg font-bold text-ink">{payments.length}</p> },
                { label: 'Review Count', value: <p className="text-lg font-bold text-ink">{(reviewStats?.total ?? 0).toLocaleString()}</p> },
                { label: 'Avg Rating', value: <p className="text-lg font-bold text-ink">{reviewStats ? `${reviewStats.avg_rating.toFixed(1)} ★` : '—'}</p> },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-paper-dark p-4">
                  <p className="text-[11px] font-semibold text-ink-soft mb-1 uppercase tracking-wide">{item.label}</p>
                  {item.value}
                </div>
              ))}
            </div>
          </Section>
        </>
      )}
    </div>
  );
}

export default function OwnerAnalyticsPage() {
  return (
    <FeatureGate feature="reports">
      <AnalyticsContent />
    </FeatureGate>
  );
}
