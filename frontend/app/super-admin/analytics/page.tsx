'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  Shield,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PriceTag } from '@/components/shared';
import {
  getPlatformAnalytics,
  type PlatformAnalytics,
} from '@/lib/services/reportService';

const ROLE_LABELS: Record<string, string> = {
  platform_admin: 'Platform Admin',
  cafe_owner: 'Cafe Owner',
  admin: 'Admin',
  staff: 'Staff',
  waiter: 'Waiter',
  kitchen_staff: 'Kitchen',
  cashier: 'Cashier',
  customer: 'Customer',
};

const ROLE_COLORS: Record<string, string> = {
  platform_admin: '#F59E0B',
  cafe_owner: '#10B981',
  admin: '#3B82F6',
  staff: '#8B5CF6',
  waiter: '#EC4899',
  kitchen_staff: '#F97316',
  cashier: '#06B6D4',
  customer: '#6B7280',
};

const formatDay = (day: string) => {
  const d = new Date(day);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

export default function SuperAdminAnalyticsPage() {
  const [analytics, setAnalytics] = useState<PlatformAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPlatformAnalytics()
      .then(setAnalytics)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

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
      .map(([role, count]) => ({ name: ROLE_LABELS[role] ?? role, value: count, role }))
      .sort((a, b) => b.value - a.value);
  }, [analytics]);

  const totalRevenue30d = (analytics?.daily_trend ?? []).reduce((s, r) => s + r.revenue, 0);
  const totalOrders30d = (analytics?.daily_trend ?? []).reduce((s, r) => s + r.orders, 0);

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

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center">
            <BarChart3 size={18} className="text-saffron" />
          </div>
          <div>
            <h1 className="font-fraunces text-2xl font-bold text-ink leading-tight">Platform Analytics</h1>
            <p className="text-ink-soft text-sm mt-0.5 font-jakarta">Deep dive into global metrics and trends</p>
          </div>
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
                        <Cell key={entry.role} fill={ROLE_COLORS[entry.role] ?? '#6B7280'} />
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
                          style={{ backgroundColor: ROLE_COLORS[entry.role] ?? '#6B7280' }}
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
            <h2 className="text-base font-bold text-ink font-fraunces mb-1 flex items-center gap-2">
              <Building2 size={16} className="text-forest" /> Platform Health
            </h2>
            <p className="text-xs text-ink-soft mb-5 font-jakarta">Key infrastructure metrics</p>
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
