'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
  Bar, BarChart, ReferenceLine,
} from 'recharts';
import {
  ArrowLeft, ArrowUpRight, ArrowDownRight, BarChart3, Building2,
  Clock, DollarSign, Flame, Loader2, Package, ShoppingBag,
  TrendingUp, Users, Utensils, Zap, Award, Star,
} from 'lucide-react';
import { getBrandOverview, type DashboardOverview } from '@/lib/services/cafeService';
import { PriceTag } from '@/components/shared';

// ─── helpers ─────────────────────────────────────────────────────────────────

function pct(today: number, yesterday: number): number | null {
  if (yesterday === 0) return today > 0 ? 100 : null;
  return Math.round(((today - yesterday) / yesterday) * 100);
}

function DeltaBadge({ today, yesterday, size = 'md' }: { today: number; yesterday: number; size?: 'sm' | 'md' }) {
  const p = pct(today, yesterday);
  if (p === null) return null;
  const up = p >= 0;
  const cls = size === 'sm' ? 'text-[10px] px-1.5 py-0.5 gap-0.5' : 'text-xs px-2 py-1 gap-1';
  return (
    <span className={`inline-flex items-center font-bold rounded-full ${cls} ${up ? 'bg-forest/10 text-forest' : 'bg-crimson/10 text-crimson'}`}>
      {up ? <ArrowUpRight size={size === 'sm' ? 10 : 12} /> : <ArrowDownRight size={size === 'sm' ? 10 : 12} />}
      {Math.abs(p)}%
    </span>
  );
}

// ─── Insight generation ───────────────────────────────────────────────────────

interface Insight {
  icon: React.ElementType;
  color: string;
  bg: string;
  title: string;
  body: string;
}

function generateInsights(data: DashboardOverview): Insight[] {
  const insights: Insight[] = [];
  const revPct = pct(data.today_revenue, data.yesterday_revenue);

  if (revPct !== null && revPct > 10) {
    insights.push({
      icon: TrendingUp, color: 'text-forest', bg: 'bg-forest/10',
      title: 'Revenue surge today',
      body: `Today's revenue is up ${revPct}% compared to yesterday — keep the momentum going!`,
    });
  } else if (revPct !== null && revPct < -15) {
    insights.push({
      icon: ArrowDownRight, color: 'text-crimson', bg: 'bg-crimson/10',
      title: 'Revenue dip detected',
      body: `Revenue dropped ${Math.abs(revPct)}% from yesterday. Consider running a promotion or checking menu availability.`,
    });
  }

  if (data.pending_orders > 3) {
    insights.push({
      icon: Clock, color: 'text-saffron', bg: 'bg-saffron/10',
      title: 'High pending orders',
      body: `${data.pending_orders} orders are still open. Make sure staff are on top of all active tables.`,
    });
  } else if (data.pending_orders === 0 && data.today_orders > 0) {
    insights.push({
      icon: Zap, color: 'text-forest', bg: 'bg-forest/10',
      title: 'All orders fulfilled',
      body: 'No pending orders — your team is running at full efficiency today!',
    });
  }

  if (data.top_item_today) {
    insights.push({
      icon: Flame, color: 'text-orange-500', bg: 'bg-orange-500/10',
      title: `"${data.top_item_today.name}" is on fire`,
      body: `Your best-seller today has ${data.top_item_today.qty} orders. Consider highlighting it on your QR menu.`,
    });
  }

  if (data.avg_order_value > 0) {
    const aov = Math.round(data.avg_order_value);
    insights.push({
      icon: Award, color: 'text-saffron', bg: 'bg-saffron/10',
      title: `Average order: Rs ${aov.toLocaleString()}`,
      body: 'Upsell drinks and add-ons at checkout to boost this number even further.',
    });
  }

  if (data.total_customers > 100) {
    insights.push({
      icon: Star, color: 'text-turmeric', bg: 'bg-turmeric-light',
      title: 'Strong customer base',
      body: `${data.total_customers.toLocaleString()} registered guests. Activate loyalty programs to retain and reward them.`,
    });
  }

  return insights.slice(0, 3);
}

// ─── Custom chart tooltip ─────────────────────────────────────────────────────

function SparkTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-ink text-paper text-xs rounded-xl px-3 py-2 shadow-lg">
      <p className="font-bold mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="text-paper/80">
          {p.name === 'revenue' ? `Rs ${Number(p.value).toLocaleString()}` : `${p.value} orders`}
        </p>
      ))}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OwnerSummaryPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getBrandOverview()
      .then((d) => { if (!cancelled) setData(d); })
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center flex-col gap-3">
        <Loader2 size={28} className="animate-spin text-saffron" />
        <p className="text-sm text-ink-soft">Loading brand overview…</p>
      </div>
    );
  }

  const sparkline = data?.sparkline ?? [];
  const maxRevenue = Math.max(1, ...sparkline.map((s) => s.revenue));
  const avgSparkRev = sparkline.length > 0 ? sparkline.reduce((s, d) => s + d.revenue, 0) / sparkline.length : 0;
  const insights = data ? generateInsights(data) : [];
  const weekTotal = sparkline.reduce((s, d) => s + d.revenue, 0);
  const weekOrders = sparkline.reduce((s, d) => s + d.orders, 0);
  const bestDay = sparkline.reduce((best, cur) => cur.revenue > (best?.revenue ?? 0) ? cur : best, sparkline[0]);

  return (
    <div className="min-h-screen bg-paper pb-16">
      <div className="mx-auto max-w-6xl px-4 md:px-6 py-6 space-y-6">

        {/* ── Page header ── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Brand Overview</p>
            <h1 className="mt-0.5 font-fraunces text-2xl md:text-3xl font-bold text-ink">
              All Branches Summary
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              Combined performance across every branch of your brand.
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-ink hover:bg-paper-dark transition-colors"
          >
            <ArrowLeft size={16} /> Back
          </button>
        </div>

        {/* ── Today KPI Strip ── */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/50 mb-3">Today&apos;s Performance</p>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">

            {/* Revenue */}
            <div className="relative bg-paper border border-border border-t-4 border-t-saffron rounded-2xl p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200 overflow-hidden">
              <div className="absolute -right-4 -top-4 w-20 h-20 bg-saffron/5 rounded-full blur-xl pointer-events-none" />
              <div className="w-10 h-10 rounded-xl bg-saffron/10 flex items-center justify-center mb-3">
                <DollarSign size={18} className="text-saffron" />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Today&apos;s Revenue</p>
              <PriceTag amount={data?.today_revenue ?? 0} className="text-2xl font-bold text-ink tracking-tight" />
              <div className="flex items-center gap-2 mt-2">
                <DeltaBadge today={data?.today_revenue ?? 0} yesterday={data?.yesterday_revenue ?? 0} size="sm" />
                <span className="text-[11px] text-ink-soft">vs yesterday</span>
              </div>
            </div>

            {/* Orders */}
            <div className="relative bg-paper border border-border border-t-4 border-t-turmeric rounded-2xl p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">
              <div className="w-10 h-10 rounded-xl bg-turmeric/10 flex items-center justify-center mb-3">
                <ShoppingBag size={18} className="text-turmeric" />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Today&apos;s Orders</p>
              <p className="text-2xl font-bold text-ink tracking-tight">{data?.today_orders ?? 0}</p>
              <div className="flex items-center gap-2 mt-2">
                <DeltaBadge today={data?.today_orders ?? 0} yesterday={data?.yesterday_orders ?? 0} size="sm" />
                <span className="text-[11px] text-ink-soft">vs yesterday</span>
              </div>
            </div>

            {/* Pending */}
            <div className={`bg-paper border border-border border-t-4 rounded-2xl p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200 ${(data?.pending_orders ?? 0) > 0 ? 'border-t-crimson' : 'border-t-forest'}`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${(data?.pending_orders ?? 0) > 0 ? 'bg-crimson/10' : 'bg-forest/10'}`}>
                <Clock size={18} className={(data?.pending_orders ?? 0) > 0 ? 'text-crimson' : 'text-forest'} />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Pending Orders</p>
              <p className={`text-2xl font-bold tracking-tight ${(data?.pending_orders ?? 0) > 0 ? 'text-crimson' : 'text-ink'}`}>
                {data?.pending_orders ?? 0}
              </p>
              <p className="text-[11px] text-ink-soft mt-2">
                {(data?.pending_orders ?? 0) > 0 ? '⚠ Needs attention' : '✓ All clear'}
              </p>
            </div>

            {/* Customers */}
            <div className="bg-paper border border-border border-t-4 border-t-ink/30 rounded-2xl p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">
              <div className="w-10 h-10 rounded-xl bg-paper-dark border border-border flex items-center justify-center mb-3">
                <Users size={18} className="text-ink" />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Total Customers</p>
              <p className="text-2xl font-bold text-ink tracking-tight">{(data?.total_customers ?? 0).toLocaleString()}</p>
              <p className="text-[11px] text-ink-soft mt-2">Registered brand guests</p>
            </div>
          </div>
        </div>

        {/* ── Chart + All-time ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* 7-day sparkline area chart */}
          <div className="lg:col-span-2 bg-paper border border-border rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-1">
              <div>
                <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                  <TrendingUp size={15} className="text-saffron" /> Last 7 Days — Revenue Trend
                </h2>
                <p className="text-xs text-ink-soft mt-0.5">Combined brand revenue across all branches</p>
              </div>
              {bestDay && (
                <div className="hidden sm:flex flex-col items-end">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/50">Best Day</p>
                  <p className="text-xs font-bold text-saffron">{bestDay.day}</p>
                </div>
              )}
            </div>

            {/* Week summary pills */}
            <div className="flex gap-3 mb-4 mt-3">
              <div className="flex-1 rounded-xl bg-saffron/8 border border-saffron/20 px-3 py-2">
                <p className="text-[9px] font-bold uppercase tracking-widest text-saffron/70">7-Day Revenue</p>
                <PriceTag amount={weekTotal} className="text-base font-bold text-saffron" />
              </div>
              <div className="flex-1 rounded-xl bg-paper-dark border border-border px-3 py-2">
                <p className="text-[9px] font-bold uppercase tracking-widest text-ink-soft/60">7-Day Orders</p>
                <p className="text-base font-bold text-ink">{weekOrders}</p>
              </div>
              <div className="flex-1 rounded-xl bg-paper-dark border border-border px-3 py-2">
                <p className="text-[9px] font-bold uppercase tracking-widest text-ink-soft/60">Daily Avg</p>
                <PriceTag amount={Math.round(avgSparkRev)} className="text-base font-bold text-ink" />
              </div>
            </div>

            {sparkline.length > 0 ? (
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sparkline} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="summaryRevGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#D97706" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#D97706" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0EDE8" />
                    <XAxis dataKey="day" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={(v) => v >= 1000 ? `${Math.round(v / 1000)}k` : v} />
                    <Tooltip content={<SparkTooltip />} />
                    <ReferenceLine y={avgSparkRev} stroke="#D97706" strokeDasharray="4 4" strokeOpacity={0.4} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#D97706"
                      strokeWidth={2.5}
                      fill="url(#summaryRevGrad)"
                      dot={{ r: 3, fill: '#D97706', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#D97706' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[180px] flex items-center justify-center text-sm text-ink-soft">
                No revenue data for the last 7 days
              </div>
            )}
          </div>

          {/* All-time stats panel */}
          <div className="flex flex-col gap-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/50">All-Time Totals</p>

            {[
              {
                label: 'Total Revenue', icon: DollarSign, bg: 'bg-saffron/10', color: 'text-saffron',
                value: <PriceTag amount={data?.total_revenue ?? 0} className="text-xl font-bold text-ink" />,
              },
              {
                label: 'Total Orders', icon: Package, bg: 'bg-turmeric/10', color: 'text-turmeric',
                value: <p className="text-xl font-bold text-ink">{(data?.total_orders ?? 0).toLocaleString()}</p>,
              },
              {
                label: 'Avg Order Value', icon: BarChart3, bg: 'bg-forest/10', color: 'text-forest',
                value: <PriceTag amount={data?.avg_order_value ?? 0} className="text-xl font-bold text-ink" />,
              },
            ].map((item) => (
              <div key={item.label} className="bg-paper border border-border rounded-2xl p-4 shadow-card flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">
                <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center shrink-0`}>
                  <item.icon size={17} className={item.color} />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-0.5">{item.label}</p>
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Daily orders bar chart ── */}
        {sparkline.length > 0 && (
          <div className="bg-paper border border-border rounded-2xl p-5 shadow-card">
            <div className="mb-4">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <ShoppingBag size={15} className="text-turmeric" /> Daily Order Volume — Last 7 Days
              </h2>
              <p className="text-xs text-ink-soft mt-0.5">Number of completed orders per day across all branches</p>
            </div>
            <div className="h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sparkline} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0EDE8" />
                  <XAxis dataKey="day" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip formatter={(v) => [v, 'Orders']} />
                  <Bar dataKey="orders" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ── Today's star + Insights ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

          {/* Top item today */}
          <div className="bg-paper border border-border rounded-2xl p-5 shadow-card">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2 mb-4">
              <Flame size={15} className="text-orange-500" /> Today&apos;s Best Seller
            </h2>
            {data?.top_item_today ? (
              <div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-saffron/20 to-orange-400/10 border border-saffron/20 flex items-center justify-center shrink-0">
                    <Utensils size={26} className="text-saffron" />
                  </div>
                  <div>
                    <p className="font-fraunces text-xl font-bold text-ink">{data.top_item_today.name}</p>
                    <p className="text-sm text-ink-soft mt-1">
                      <span className="font-bold text-saffron text-base">{data.top_item_today.qty}</span> orders today
                    </p>
                  </div>
                </div>
                {/* Progress vs daily avg */}
                <div className="rounded-xl bg-paper-dark border border-border p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-ink-soft">Share of today&apos;s orders</p>
                    <span className="text-xs font-bold text-saffron">
                      {data.today_orders > 0 ? Math.round((data.top_item_today.qty / data.today_orders) * 100) : 0}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-paper overflow-hidden">
                    <div
                      className="h-full rounded-full bg-saffron transition-all duration-700"
                      style={{ width: `${data.today_orders > 0 ? Math.min(100, (data.top_item_today.qty / data.today_orders) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-14 h-14 rounded-2xl bg-paper-dark flex items-center justify-center mb-3">
                  <Utensils size={24} className="text-ink-soft/30" />
                </div>
                <p className="text-sm font-semibold text-ink">No orders yet today</p>
                <p className="text-xs text-ink-soft mt-1">Best-seller will appear once orders come in</p>
              </div>
            )}
          </div>

          {/* AI-style insights panel */}
          <div className="bg-paper border border-border rounded-2xl p-5 shadow-card">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2 mb-4">
              <Zap size={15} className="text-saffron" /> Smart Insights
            </h2>
            {insights.length > 0 ? (
              <div className="space-y-3">
                {insights.map((insight, i) => (
                  <div key={i} className={`flex gap-3 rounded-xl ${insight.bg} p-3`}>
                    <div className="shrink-0 mt-0.5">
                      <insight.icon size={14} className={insight.color} />
                    </div>
                    <div>
                      <p className={`text-xs font-bold ${insight.color} mb-0.5`}>{insight.title}</p>
                      <p className="text-xs text-ink-soft leading-relaxed">{insight.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-14 h-14 rounded-2xl bg-paper-dark flex items-center justify-center mb-3">
                  <Zap size={24} className="text-ink-soft/30" />
                </div>
                <p className="text-sm font-semibold text-ink">No insights yet</p>
                <p className="text-xs text-ink-soft mt-1">Insights appear as your cafe collects order data</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Period breakdown (sparkline as mini bar cards) ── */}
        {sparkline.length > 0 && (
          <div className="bg-paper border border-border rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                  <Building2 size={15} className="text-saffron" /> Daily Revenue Breakdown
                </h2>
                <p className="text-xs text-ink-soft mt-0.5">Last 7 days · sorted by date</p>
              </div>
            </div>
            <div className="space-y-2.5">
              {[...sparkline].reverse().map((point) => {
                const barPct = Math.max(4, (point.revenue / maxRevenue) * 100);
                const isToday = point.day === sparkline[sparkline.length - 1]?.day;
                return (
                  <div key={point.date} className={`flex items-center gap-3 p-2.5 rounded-xl transition-colors ${isToday ? 'bg-saffron/5 border border-saffron/20' : 'hover:bg-paper-dark/40'}`}>
                    <div className="w-24 shrink-0">
                      <p className={`text-sm font-semibold ${isToday ? 'text-saffron' : 'text-ink'}`}>{point.day}</p>
                      {isToday && <span className="text-[9px] font-bold uppercase tracking-widest text-saffron/70">Today</span>}
                    </div>
                    <div className="flex-1 h-2.5 rounded-full bg-paper-dark overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${isToday ? 'bg-saffron' : 'bg-saffron/50'}`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-3 shrink-0 min-w-[130px] justify-end">
                      <span className="text-xs text-ink-soft">{point.orders} orders</span>
                      <PriceTag amount={point.revenue} className="text-sm font-bold text-ink" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
