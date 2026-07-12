'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BarChart3,
  Building2,
  DollarSign,
  Loader2,
  Package,
  Search,
  Shield,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PriceTag, LoadError } from '@/components/shared';
import { PLAN_CHIP_COLORS, PLAN_DOT_COLORS, ROLE_CHART_COLORS, planLabel, roleLabel } from '@/lib/display';
import { getPlatformAnalytics, type PlatformAnalytics } from '@/lib/services/reportService';

function planClass(plan: string) {
  return PLAN_CHIP_COLORS[plan] ?? 'bg-paper-dark text-ink-soft border-border';
}

function planDotClass(plan: string) {
  return PLAN_DOT_COLORS[plan] ?? 'bg-ink-soft/40';
}


const formatDay = (day: string) => {
  const d = new Date(day);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

export default function SuperAdminAnalyticsPage() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState<PlatformAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [focusCafeId, setFocusCafeId] = useState('');
  const [selectedCafeIds, setSelectedCafeIds] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [drilldownSearch, setDrilldownSearch] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (dateFrom) params.date_from = new Date(dateFrom).toISOString();
    if (dateTo) params.date_to = new Date(dateTo).toISOString();

    getPlatformAnalytics(params)
      .then((analyticsData) => {
        setAnalytics(analyticsData);
        setFocusCafeId((current) => current || analyticsData.cafe_comparison[0]?.id || '');
        setSelectedCafeIds((current) => (current.length >= 2 ? current : analyticsData.cafe_comparison.slice(0, 2).map((row) => row.id)));
        setLoadError(null);
      })
      .catch(() => setLoadError('Could not load platform analytics.'))
      .finally(() => setLoading(false));
  }, [dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  const revenueChartData = useMemo(
    () => (analytics?.daily_trend ?? []).map((row) => ({
      day: formatDay(row.day),
      revenue: row.revenue,
      orders: row.orders,
    })),
    [analytics]
  );

  const roleChartData = useMemo(() => {
    if (!analytics) return [];
    return Object.entries(analytics.users_by_role)
      .filter(([, count]) => count > 0)
      .map(([role, count]) => ({ name: roleLabel(role), value: count, role }))
      .sort((a, b) => b.value - a.value);
  }, [analytics]);

  const totalRevenue30d = (analytics?.daily_trend ?? []).reduce((s, r) => s + r.revenue, 0);
  const totalOrders30d = (analytics?.daily_trend ?? []).reduce((s, r) => s + r.orders, 0);
  const cafeComparison = useMemo(() => analytics?.cafe_comparison ?? [], [analytics]);
  const topCafe = cafeComparison[0] ?? null;
  const avgRevenuePerCafe = analytics?.avg_revenue_per_cafe ?? 0;
  const avgOrdersPerCafe = analytics?.avg_orders_per_cafe ?? 0;
  const focusCafe = cafeComparison.find((row) => row.id === focusCafeId) ?? null;
  const selectedCafeRows = cafeComparison.filter((row) => selectedCafeIds.includes(row.id));
  const selectedCafeCount = selectedCafeRows.length;
  const selectedRevenue = selectedCafeRows.reduce((sum, row) => sum + row.revenue, 0);
  const selectedOrders = selectedCafeRows.reduce((sum, row) => sum + row.orders, 0);
  const selectedCustomers = selectedCafeRows.reduce((sum, row) => sum + row.customers, 0);
  const compareAverageRevenue = selectedCafeCount > 0 ? selectedRevenue / selectedCafeCount : 0;
  const compareAverageOrders = selectedCafeCount > 0 ? selectedOrders / selectedCafeCount : 0;

  const filteredComparison = useMemo(() => {
    const q = drilldownSearch.trim().toLowerCase();
    if (!q) return cafeComparison;
    return cafeComparison.filter((row) => row.name.toLowerCase().includes(q) || row.plan_tier.toLowerCase().includes(q));
  }, [cafeComparison, drilldownSearch]);

  const healthScore = useMemo(() => {
    if (!analytics || revenueChartData.length < 4) return null;
    const half = Math.floor(revenueChartData.length / 2);
    const firstHalf = revenueChartData.slice(0, half).reduce((s, r) => s + r.orders, 0);
    const secondHalf = revenueChartData.slice(half).reduce((s, r) => s + r.orders, 0);
    const trend = firstHalf > 0 ? ((secondHalf - firstHalf) / firstHalf) * 100 : 0;
    const activePct = analytics.total_cafes > 0 ? (analytics.active_cafes / analytics.total_cafes) * 100 : 0;
    if (trend >= 5 && activePct >= 80) return { label: 'Healthy', color: 'text-forest', bg: 'bg-forest/10', border: 'border-forest/20' };
    if (trend >= 0 && activePct >= 60) return { label: 'Stable', color: 'text-turmeric', bg: 'bg-turmeric/10', border: 'border-turmeric/20' };
    return { label: 'Needs attention', color: 'text-crimson', bg: 'bg-crimson/10', border: 'border-crimson/20' };
  }, [analytics, revenueChartData]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <div className="flex items-center gap-3 text-ink-soft">
          <Loader2 size={22} className="animate-spin text-saffron" />
          <span className="text-sm font-medium font-jakarta">Loading platform analytics…</span>
        </div>
      </div>
    );
  }

  if (loadError && !analytics) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <div className="w-full max-w-md px-4">
          <LoadError message={loadError} onRetry={load} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center">
            <BarChart3 size={18} className="text-saffron" />
          </div>
          <div>
            <h1 className="font-fraunces text-2xl font-bold text-ink leading-tight">Platform Analytics</h1>
            <p className="text-ink-soft text-sm mt-0.5 font-jakarta">Deep dive into global metrics and trends</p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-paper-dark p-2 rounded-xl border border-border">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="bg-paper border border-border rounded-md px-2 py-1 text-sm text-ink outline-none focus:border-saffron min-w-[120px]"
          />
          <span className="text-ink-soft text-sm">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="bg-paper border border-border rounded-md px-2 py-1 text-sm text-ink outline-none focus:border-saffron min-w-[120px]"
          />
        </div>
      </div>

      <div className="px-5 md:px-8 py-7 max-w-7xl space-y-8">

        {/* KPI Cards — all-time platform totals */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">All-Time Platform Totals</p>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {[
              { label: 'Total Revenue', value: <PriceTag amount={analytics?.total_revenue ?? 0} className="text-xl font-bold text-ink" />, icon: DollarSign, bg: 'bg-saffron/10', color: 'text-saffron', border: 'border-l-saffron' },
              { label: 'Avg Order', value: <PriceTag amount={analytics?.avg_order_value ?? 0} className="text-xl font-bold text-ink" />, icon: TrendingUp, bg: 'bg-forest/10', color: 'text-forest', border: 'border-l-forest' },
              { label: 'Total Orders', value: <span className="text-xl font-bold text-ink">{(analytics?.total_orders ?? 0).toLocaleString()}</span>, icon: Package, bg: 'bg-turmeric/10', color: 'text-turmeric', border: 'border-l-turmeric' },
              { label: 'Total Users', value: <span className="text-xl font-bold text-ink">{(analytics?.total_users ?? 0).toLocaleString()}</span>, icon: Users, bg: 'bg-saffron/10', color: 'text-saffron', border: 'border-l-saffron' },
              { label: 'Active Cafes', value: <span className="text-xl font-bold text-ink">{analytics?.active_cafes ?? 0}</span>, icon: Building2, bg: 'bg-forest/10', color: 'text-forest', border: 'border-l-forest' },
              { label: 'Total Cafes', value: <span className="text-xl font-bold text-ink">{analytics?.total_cafes ?? 0}</span>, icon: Shield, bg: 'bg-crimson/10', color: 'text-crimson', border: 'border-l-crimson' },
            ].map((card) => (
              <div key={card.label} className={`bg-paper rounded-2xl border border-border border-l-4 ${card.border} shadow-card p-4 hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200`}>
                <div className={`w-8 h-8 rounded-xl ${card.bg} flex items-center justify-center mb-3`}>
                  <card.icon size={16} className={card.color} />
                </div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-1">{card.label}</p>
                <div className="font-jakarta">{card.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 30-Day Trend */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">Last 30 Days</p>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            {/* Revenue trend */}
            <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-base font-bold text-ink font-fraunces flex items-center gap-2">
                  <Activity size={16} className="text-saffron" /> Revenue Trend
                </h2>
                <PriceTag amount={totalRevenue30d} className="text-sm font-bold text-ink-soft" />
              </div>
              <p className="text-xs text-ink-soft mb-4 font-jakarta">Daily platform revenue (last 30 days)</p>
              {revenueChartData.length > 0 ? (
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={revenueChartData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="day" tick={{ fill: '#6B7280', fontSize: 11 }} interval={4} />
                      <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                      <Tooltip formatter={(v) => [`Rs ${Number(v).toLocaleString()}`, 'Revenue']} />
                      <Area type="monotone" dataKey="revenue" stroke="#F59E0B" strokeWidth={2.5} fill="url(#revGradient)" dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[220px] flex items-center justify-center text-ink-soft text-sm">No order data in last 30 days</div>
              )}
            </section>

            {/* Orders trend */}
            <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-base font-bold text-ink font-fraunces flex items-center gap-2">
                  <Package size={16} className="text-forest" /> Orders Trend
                </h2>
                <span className="text-sm font-bold text-ink-soft font-jakarta">{totalOrders30d.toLocaleString()} orders</span>
              </div>
              <p className="text-xs text-ink-soft mb-4 font-jakarta">Daily order count (last 30 days)</p>
              {revenueChartData.length > 0 ? (
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChartData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="day" tick={{ fill: '#6B7280', fontSize: 11 }} interval={4} />
                      <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} allowDecimals={false} />
                      <Tooltip formatter={(v) => [`${v}`, 'Orders']} />
                      <Bar dataKey="orders" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[220px] flex items-center justify-center text-ink-soft text-sm">No order data in last 30 days</div>
              )}
            </section>
          </div>
        </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="bg-paper rounded-2xl border border-border shadow-card p-5 xl:col-span-2 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Cafe Drilldown</p>
                <h2 className="text-base font-bold text-ink font-fraunces mt-1">Filter and compare cafes</h2>
              </div>
              <button
                type="button"
                onClick={() => { if (focusCafe) router.push(`/super-admin/cafes/${focusCafe.id}`); }}
                disabled={!focusCafe}
                className="min-h-10 rounded-xl border border-saffron/30 px-3 text-sm font-semibold text-saffron hover:bg-saffron/5 transition-colors disabled:opacity-50"
              >
                Open cafe details
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Focus cafe</span>
                <select
                  value={focusCafeId}
                  onChange={(e) => setFocusCafeId(e.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm text-ink outline-none focus:border-saffron"
                >
                  <option value="">All cafes</option>
                  {cafeComparison.map((row) => (
                    <option key={row.id} value={row.id}>{row.name}</option>
                  ))}
                </select>
              </label>

              <div className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Select cafes to compare</span>
                <div className="mt-2 flex flex-wrap gap-2 max-h-28 overflow-auto rounded-xl border border-border bg-paper-dark p-2">
                  {cafeComparison.map((row) => {
                    const active = selectedCafeIds.includes(row.id);
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => setSelectedCafeIds((current) => current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id])}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${active ? 'border-saffron bg-saffron text-white' : 'border-border bg-white text-ink-soft hover:text-ink'}`}
                      >
                        <span>{row.name}</span>
                        <span className="opacity-80">{planLabel(row.plan_tier)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { label: 'Selected cafes', value: selectedCafeCount.toString(), sub: selectedCafeCount >= 2 ? 'Ready to compare' : 'Select at least 2' },
                { label: 'Combined revenue', value: <PriceTag amount={selectedRevenue} />, sub: `${selectedCafeCount} cafes` },
                { label: 'Combined orders', value: selectedOrders.toLocaleString(), sub: `${selectedCustomers.toLocaleString()} customers` },
              ].map((card) => (
                <div key={card.label} className="rounded-2xl bg-paper-dark p-4">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">{card.label}</p>
                  <div className="mt-2 text-xl font-bold text-ink">{card.value}</div>
                  <p className="text-[11px] text-ink-soft font-jakarta mt-1">{card.sub}</p>
                </div>
              ))}
            </div>

            {selectedCafeRows.length >= 2 && (
              <div className="rounded-2xl border border-saffron/20 bg-saffron-light p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-ink font-jakarta">Selected Comparison</p>
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {selectedCafeRows.map((row) => (
                    <div key={row.id} className="rounded-xl bg-white border border-border p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-ink">{row.name}</p>
                          <p className="text-[11px] text-ink-soft">{planLabel(row.plan_tier)}{row.is_active ? '' : ' · inactive'}</p>
                        </div>
                        <button type="button" onClick={() => router.push(`/super-admin/cafes/${row.id}`)} className="text-[11px] font-semibold text-saffron hover:underline">Open</button>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div><p className="text-ink-soft">Revenue</p><p className="font-semibold text-ink"><PriceTag amount={row.revenue} /></p></div>
                        <div><p className="text-ink-soft">Orders</p><p className="font-semibold text-ink">{row.orders.toLocaleString()}</p></div>
                        <div><p className="text-ink-soft">Revenue share</p><p className="font-semibold text-ink">{row.revenue_share_pct.toFixed(1)}%</p></div>
                        <div><p className="text-ink-soft">Orders share</p><p className="font-semibold text-ink">{row.orders_share_pct.toFixed(1)}%</p></div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 text-xs text-ink-soft font-jakarta">
                  Average revenue: <span className="font-semibold text-ink">Rs {compareAverageRevenue.toFixed(0)}</span> · Average orders: <span className="font-semibold text-ink">{compareAverageOrders.toFixed(1)}</span>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <div className="mb-3 relative max-w-xs">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
                <input
                  value={drilldownSearch}
                  onChange={(e) => setDrilldownSearch(e.target.value)}
                  placeholder="Filter by cafe or plan…"
                  className="h-9 w-full pl-9 pr-3 rounded-lg border border-border outline-none focus:border-saffron text-sm"
                />
              </div>
              <table className="min-w-full text-left">
                <thead>
                  <tr className="border-b border-border text-[10px] uppercase tracking-widest text-ink-soft/60">
                    <th className="py-3 pr-3 w-10"></th>
                    <th className="py-3 pr-4">Rank</th>
                    <th className="py-3 pr-4">Cafe</th>
                    <th className="py-3 pr-4">Plan</th>
                    <th className="py-3 pr-4">Revenue</th>
                    <th className="py-3 pr-4">Orders</th>
                    <th className="py-3 pr-4">Customers</th>
                    <th className="py-3 pr-4">Vs Avg Revenue</th>
                    <th className="py-3 pr-4">Vs Avg Orders</th>
                    <th className="py-3 pr-4"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredComparison.map((row) => {
                    const selected = selectedCafeIds.includes(row.id);
                    const focused = focusCafeId === row.id;
                    return (
                      <tr key={row.id} className={`border-b border-border/70 last:border-0 ${focused ? 'bg-saffron-light/40' : ''}`}>
                        <td className="py-3 pr-3 align-top">
                          <button
                            type="button"
                            aria-label={`Toggle ${row.name} for comparison`}
                            onClick={() => setSelectedCafeIds((current) => current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id])}
                            className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center ${selected ? 'border-saffron bg-saffron text-white' : 'border-border bg-white text-transparent'}`}
                          >
                            ✓
                          </button>
                        </td>
                        <td className="py-3 pr-4 text-sm font-bold text-ink">#{row.rank}</td>
                        <td className="py-3 pr-4">
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold text-ink">{row.name}</span>
                            <span className="text-[11px] text-ink-soft">{row.is_active ? '' : 'inactive'}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${planClass(row.plan_tier)}`}>
                            <span className={`mr-1 h-1.5 w-1.5 rounded-full ${planDotClass(row.plan_tier)}`} />
                            {planLabel(row.plan_tier)}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-sm font-semibold text-ink"><PriceTag amount={row.revenue} /></td>
                        <td className="py-3 pr-4 text-sm font-semibold text-ink">{row.orders.toLocaleString()}</td>
                        <td className="py-3 pr-4 text-sm font-semibold text-ink">{row.customers.toLocaleString()}</td>
                        <td className={`py-3 pr-4 text-sm font-semibold ${row.revenue_vs_platform_avg_pct >= 0 ? 'text-forest' : 'text-crimson'}`}>
                          <span className="inline-flex items-center gap-1">
                            {row.revenue_vs_platform_avg_pct >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                            {row.revenue_vs_platform_avg_pct >= 0 ? '+' : ''}{row.revenue_vs_platform_avg_pct.toFixed(1)}%
                          </span>
                        </td>
                        <td className={`py-3 pr-4 text-sm font-semibold ${row.orders_vs_platform_avg_pct >= 0 ? 'text-forest' : 'text-crimson'}`}>
                          <span className="inline-flex items-center gap-1">
                            {row.orders_vs_platform_avg_pct >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                            {row.orders_vs_platform_avg_pct >= 0 ? '+' : ''}{row.orders_vs_platform_avg_pct.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-right">
                          <button type="button" onClick={() => router.push(`/super-admin/cafes/${row.id}`)} className="text-xs font-semibold text-saffron hover:underline">Details</button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredComparison.length === 0 && (
                    <tr><td colSpan={10} className="py-8 text-center text-sm text-ink-soft">No cafes match your search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-paper rounded-2xl border border-border shadow-card p-5 space-y-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Platform Average</p>
              <div className="mt-2 space-y-3">
                <div>
                  <p className="text-xs text-ink-soft">Revenue / cafe</p>
                  <p className="text-2xl font-bold text-ink font-jakarta"><PriceTag amount={avgRevenuePerCafe} /></p>
                </div>
                <div>
                  <p className="text-xs text-ink-soft">Orders / cafe</p>
                  <p className="text-2xl font-bold text-ink font-jakarta">{avgOrdersPerCafe.toFixed(1)}</p>
                </div>
              </div>
            </div>
            <div className="pt-4 border-t border-border">
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Focused cafe</p>
              {focusCafe ? (
                <div className="mt-2 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-3"><span className="text-ink-soft">Name</span><span className="font-semibold text-ink">{focusCafe.name}</span></div>
                  <div className="flex items-center justify-between gap-3"><span className="text-ink-soft">Revenue</span><span className="font-semibold text-ink"><PriceTag amount={focusCafe.revenue} /></span></div>
                  <div className="flex items-center justify-between gap-3"><span className="text-ink-soft">Orders</span><span className="font-semibold text-ink">{focusCafe.orders.toLocaleString()}</span></div>
                  <div className="flex items-center justify-between gap-3"><span className="text-ink-soft">Revenue vs avg</span><span className={`font-semibold ${focusCafe.revenue_vs_platform_avg_pct >= 0 ? 'text-forest' : 'text-crimson'}`}>{focusCafe.revenue_vs_platform_avg_pct >= 0 ? '+' : ''}{focusCafe.revenue_vs_platform_avg_pct.toFixed(1)}%</span></div>
                  <div className="flex items-center justify-between gap-3"><span className="text-ink-soft">Orders vs avg</span><span className={`font-semibold ${focusCafe.orders_vs_platform_avg_pct >= 0 ? 'text-forest' : 'text-crimson'}`}>{focusCafe.orders_vs_platform_avg_pct >= 0 ? '+' : ''}{focusCafe.orders_vs_platform_avg_pct.toFixed(1)}%</span></div>
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink-soft">Pick a cafe to see its details here.</p>
              )}
            </div>
            <div className="pt-4 border-t border-border">
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Leaders</p>
              <div className="mt-2 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3"><span className="text-ink-soft">Top revenue</span><span className="font-semibold text-ink">{topCafe?.name ?? 'N/A'}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-ink-soft">Revenue share</span><span className="font-semibold text-ink">{topCafe ? `${topCafe.revenue_share_pct.toFixed(1)}%` : '0%'}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-ink-soft">Orders share</span><span className="font-semibold text-ink">{topCafe ? `${topCafe.orders_share_pct.toFixed(1)}%` : '0%'}</span></div>
              </div>
            </div>
          </div>
        </div>
        {/* Users by Role + Platform Health */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

          {/* Users by Role */}
          <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
            <h2 className="text-base font-bold text-ink font-fraunces mb-1 flex items-center gap-2">
              <Users size={16} className="text-saffron" /> Users by Role
            </h2>
            <p className="text-xs text-ink-soft mb-5 font-jakarta">Platform-wide user distribution</p>
            {roleChartData.length > 0 ? (
              <div className="flex flex-col md:flex-row items-start gap-5">
                <div className="shrink-0">
                  <PieChart width={160} height={160}>
                    <Pie
                      data={roleChartData}
                      cx={75}
                      cy={75}
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={2}
                      dataKey="value"
                      stroke="none"
                    >
                      {roleChartData.map((entry) => (
                        <Cell key={entry.role} fill={ROLE_CHART_COLORS[entry.role] ?? '#6B7280'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v, n) => [v, n]} />
                  </PieChart>
                </div>
                <div className="flex flex-col gap-2 flex-1 min-w-0">
                  {roleChartData.map((entry) => (
                    <div key={entry.role} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ROLE_CHART_COLORS[entry.role] ?? '#6B7280' }}
                        />
                        <span className="text-sm text-ink font-jakarta truncate">{entry.name}</span>
                      </div>
                      <span className="text-sm font-bold text-ink font-jakarta shrink-0">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-soft">No user data available.</p>
            )}
          </section>

          {/* Platform Health */}
          <section className="bg-paper border border-border rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-base font-bold text-ink font-fraunces flex items-center gap-2">
                <Building2 size={16} className="text-forest" /> Platform Health
              </h2>
              {healthScore && (
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${healthScore.bg} ${healthScore.color} ${healthScore.border}`}>
                  {healthScore.label}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-soft mb-4 font-jakarta">Key infrastructure metrics</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Active Cafes', value: analytics?.active_cafes ?? 0, icon: Building2, color: 'text-forest', bg: 'bg-forest/10' },
                { label: 'Total Cafes', value: analytics?.total_cafes ?? 0, icon: Building2, color: 'text-ink-soft', bg: 'bg-paper-dark' },
                { label: 'Total Users', value: analytics?.total_users ?? 0, icon: Users, color: 'text-saffron', bg: 'bg-saffron/10' },
                { label: 'Total Orders', value: analytics?.total_orders ?? 0, icon: Package, color: 'text-turmeric', bg: 'bg-turmeric/10' },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-paper-dark p-4">
                  <div className={`w-8 h-8 rounded-lg ${item.bg} flex items-center justify-center mb-2`}>
                    <item.icon size={15} className={item.color} />
                  </div>
                  <p className="text-[11px] text-ink-soft font-jakarta font-semibold">{item.label}</p>
                  <p className="text-xl font-bold text-ink font-jakarta mt-0.5">{item.value.toLocaleString()}</p>
                </div>
              ))}
            </div>

            {revenueChartData.length > 0 && (
              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-1">30-day revenue trend</p>
                  <div className="h-12">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={revenueChartData} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
                        <Line type="monotone" dataKey="revenue" stroke="#F59E0B" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-1">30-day orders trend</p>
                  <div className="h-12">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={revenueChartData} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
                        <Line type="monotone" dataKey="orders" stroke="#10B981" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-4 p-3 rounded-xl border border-saffron/20 bg-saffron-light">
              <div className="flex items-center gap-2 mb-1">
                <Shield size={12} className="text-saffron" />
                <p className="text-xs font-bold text-ink font-jakarta">30-Day Window</p>
              </div>
              <p className="text-xs text-ink-soft font-jakarta">
                {totalOrders30d.toLocaleString()} orders · Rs {totalRevenue30d.toLocaleString()} revenue in the last 30 days
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
