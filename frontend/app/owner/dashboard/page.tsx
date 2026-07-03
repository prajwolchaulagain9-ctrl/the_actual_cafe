'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  ArrowRight, ArrowUpRight, ArrowDownRight, BarChart3, Clock,
  DollarSign, Flame, Loader2, Package, QrCode, RefreshCw,
  ShoppingBag, Star, TrendingUp, Users, Utensils,
} from 'lucide-react';
import { getDashboardOverview, type DashboardOverview } from '@/lib/services/cafeService';
import { PriceTag } from '@/components/shared';

function pctChange(today: number, yesterday: number): number | null {
  if (yesterday === 0) return today > 0 ? 100 : null;
  return Math.round(((today - yesterday) / yesterday) * 100);
}

function DeltaBadge({ today, yesterday }: { today: number; yesterday: number }) {
  const pct = pctChange(today, yesterday);
  if (pct === null) return null;
  const up = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-bold px-1.5 py-0.5 rounded-full ${up ? 'bg-forest/10 text-forest' : 'bg-crimson/10 text-crimson'}`}>
      {up ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
      {Math.abs(pct)}%
    </span>
  );
}

const QUICK_LINKS = [
  { label: 'Analytics', icon: BarChart3, path: '/owner/analytics', color: 'text-saffron', bg: 'bg-saffron/10' },
  { label: 'Menu', icon: Utensils, path: '/owner/menu', color: 'text-forest', bg: 'bg-forest/10' },
  { label: 'Tables & QR', icon: QrCode, path: '/owner/tables', color: 'text-blue-600', bg: 'bg-blue-50' },
  { label: 'Reviews', icon: Star, path: '/owner/reviews', color: 'text-purple-600', bg: 'bg-purple-50' },
];

export default function OwnerDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const overview = await getDashboardOverview();
      setData(overview);
      setLastRefresh(new Date());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // Auto-refresh every 2 minutes
    const id = setInterval(() => load(false), 120_000);
    return () => clearInterval(id);
  }, []);

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' :
    hour < 17 ? 'Good afternoon' : 'Good evening';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32 text-ink-soft">
        <Loader2 size={24} className="animate-spin text-saffron mr-2" /> Loading dashboard…
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto pb-20 font-jakarta">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-ink font-fraunces">
            {greeting} 👋
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Here&apos;s what&apos;s happening at your cafe today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-soft hidden sm:block">
            Updated {lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <button
            onClick={() => load()}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-border text-sm font-semibold text-ink flex items-center gap-1.5 hover:bg-paper-dark transition-colors disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Today's KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today Revenue */}
        <div className="bg-paper border border-border border-l-4 border-l-saffron rounded-2xl p-5 shadow-card hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">
          <div className="w-10 h-10 rounded-xl bg-saffron/10 flex items-center justify-center mb-4">
            <DollarSign size={18} className="text-saffron" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Today&apos;s Revenue</p>
          <PriceTag amount={data?.today_revenue ?? 0} className="text-2xl font-bold text-ink" />
          <div className="flex items-center gap-1.5 mt-1">
            <DeltaBadge today={data?.today_revenue ?? 0} yesterday={data?.yesterday_revenue ?? 0} />
            <span className="text-xs text-ink-soft">vs yesterday</span>
          </div>
        </div>

        {/* Today Orders */}
        <div className="bg-paper border border-border border-l-4 border-l-turmeric rounded-2xl p-5 shadow-card hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">
          <div className="w-10 h-10 rounded-xl bg-turmeric/10 flex items-center justify-center mb-4">
            <ShoppingBag size={18} className="text-turmeric" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Today&apos;s Orders</p>
          <p className="text-2xl font-bold text-ink">{data?.today_orders ?? 0}</p>
          <div className="flex items-center gap-1.5 mt-1">
            <DeltaBadge today={data?.today_orders ?? 0} yesterday={data?.yesterday_orders ?? 0} />
            <span className="text-xs text-ink-soft">vs yesterday</span>
          </div>
        </div>

        {/* Pending Orders */}
        <div className={`bg-paper border border-border border-l-4 rounded-2xl p-5 shadow-card hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200 ${(data?.pending_orders ?? 0) > 0 ? 'border-l-orange-400' : 'border-l-forest'}`}>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${(data?.pending_orders ?? 0) > 0 ? 'bg-orange-50' : 'bg-forest/10'}`}>
            <Clock size={18} className={(data?.pending_orders ?? 0) > 0 ? 'text-orange-500' : 'text-forest'} />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Pending Orders</p>
          <p className={`text-2xl font-bold ${(data?.pending_orders ?? 0) > 0 ? 'text-orange-500' : 'text-ink'}`}>
            {data?.pending_orders ?? 0}
          </p>
          <p className="text-xs text-ink-soft mt-1">
            {(data?.pending_orders ?? 0) > 0 ? 'Needs attention' : 'All clear'}
          </p>
        </div>

        {/* Total Customers */}
        <div className="bg-paper border border-border border-l-4 border-l-forest rounded-2xl p-5 shadow-card hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">
          <div className="w-10 h-10 rounded-xl bg-forest/10 flex items-center justify-center mb-4">
            <Users size={18} className="text-forest" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Total Customers</p>
          <p className="text-2xl font-bold text-ink">{(data?.total_customers ?? 0).toLocaleString()}</p>
          <p className="text-xs text-ink-soft mt-1">Registered guests</p>
        </div>
      </div>

      {/* 7-day sparkline + All-time stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* 7-day sparkline */}
        <div className="lg:col-span-2 bg-paper border border-border rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <TrendingUp size={16} className="text-saffron" /> Last 7 Days
              </h2>
              <p className="text-xs text-ink-soft mt-0.5">Daily revenue (paid orders)</p>
            </div>
            <button
              onClick={() => router.push('/owner/analytics')}
              className="text-xs font-semibold text-saffron hover:underline flex items-center gap-1"
            >
              Full analytics <ArrowRight size={12} />
            </button>
          </div>
          {(data?.sparkline?.length ?? 0) > 0 ? (
            <div className="h-[160px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data!.sparkline} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashSparkGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D97706" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#D97706" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                  <XAxis dataKey="day" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} tickFormatter={(v) => v >= 1000 ? `${Math.round(v / 1000)}k` : v} />
                  <Tooltip formatter={(v) => [`Rs ${Number(v).toLocaleString()}`, 'Revenue']} />
                  <Area type="monotone" dataKey="revenue" stroke="#D97706" strokeWidth={2.5} fill="url(#dashSparkGrad)" dot={false} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[160px] flex items-center justify-center text-sm text-ink-soft">No data yet this week</div>
          )}
        </div>

        {/* All-time stats */}
        <div className="flex flex-col gap-4">
          {[
            { label: 'Total Revenue', value: <PriceTag amount={data?.total_revenue ?? 0} className="text-xl font-bold text-ink" />, icon: DollarSign, bg: 'bg-saffron/10', color: 'text-saffron' },
            { label: 'Total Orders', value: <p className="text-xl font-bold text-ink">{(data?.total_orders ?? 0).toLocaleString()}</p>, icon: Package, bg: 'bg-turmeric/10', color: 'text-turmeric' },
            { label: 'Avg Order Value', value: <PriceTag amount={data?.avg_order_value ?? 0} className="text-xl font-bold text-ink" />, icon: TrendingUp, bg: 'bg-forest/10', color: 'text-forest' },
          ].map((item) => (
            <div key={item.label} className="bg-paper border border-border rounded-2xl p-4 shadow-card flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center shrink-0`}>
                <item.icon size={17} className={item.color} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 mb-0.5">{item.label}</p>
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top item today + Quick links */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Top item today */}
        <div className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink flex items-center gap-2 mb-4">
            <Flame size={16} className="text-orange-500" /> Today&apos;s Star
          </h2>
          {data?.top_item_today ? (
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-saffron/10 flex items-center justify-center shrink-0">
                <Utensils size={24} className="text-saffron" />
              </div>
              <div>
                <p className="text-lg font-bold text-ink font-fraunces">{data.top_item_today.name}</p>
                <p className="text-sm text-ink-soft mt-0.5">
                  <span className="font-bold text-saffron">{data.top_item_today.qty}</span> orders today
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <Utensils size={28} className="text-ink-soft/30 mb-2" />
              <p className="text-sm font-semibold text-ink">No orders yet today</p>
              <p className="text-xs text-ink-soft mt-0.5">Star item will appear once orders come in</p>
            </div>
          )}
        </div>

        {/* Quick links */}
        <div className="bg-paper border border-border rounded-2xl p-5 shadow-card">
          <h2 className="text-base font-bold text-ink mb-4">Quick Access</h2>
          <div className="grid grid-cols-2 gap-3">
            {QUICK_LINKS.map((link) => (
              <button
                key={link.path}
                onClick={() => router.push(link.path)}
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-paper-dark transition-colors text-left active:scale-95"
              >
                <div className={`w-9 h-9 rounded-xl ${link.bg} flex items-center justify-center shrink-0`}>
                  <link.icon size={17} className={link.color} />
                </div>
                <span className="text-sm font-semibold text-ink">{link.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}
