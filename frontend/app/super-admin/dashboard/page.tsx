'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle, Building2, ChevronDown, ChevronUp, DollarSign, Loader2, Package,
  Shield, Star, TrendingUp, Users, WalletCards, XCircle, Zap, Clock,
} from 'lucide-react';
import { PriceTag, LoadError } from '@/components/shared';
import { getPlatformSummary, type PlatformSummary } from '@/lib/services/reportService';
import { listCafes, type CafeListItem } from '@/lib/services/cafeService';
import { listCafeRequests, type CafeRequest } from '@/lib/services/cafeRequestService';
import { formatShortDate, money } from '@/lib/display';


export default function SuperAdminDashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [cafes, setCafes] = useState<CafeListItem[]>([]);
  const [requests, setRequests] = useState<CafeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);

  const [period, setPeriod] = useState<'today' | '7d' | '30d' | 'all'>('30d');

  const load = useCallback(() => {
    setLoading(true);
    let date_from: string | undefined = undefined;
    const now = new Date();
    if (period === 'today') {
      now.setHours(0, 0, 0, 0);
      date_from = now.toISOString();
    } else if (period === '7d') {
      now.setDate(now.getDate() - 7);
      date_from = now.toISOString();
    } else if (period === '30d') {
      now.setDate(now.getDate() - 30);
      date_from = now.toISOString();
    }

    Promise.all([
      getPlatformSummary({ date_from }),
      listCafes(),
      listCafeRequests(),
    ]).then(([s, c, r]) => {
      setSummary(s); setCafes(c); setRequests(r); setLoadError(null);
    }).catch(() => setLoadError('Could not load platform data.'))
      .finally(() => setLoading(false));
  }, [period]);

  useEffect(() => { load(); }, [load]);

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const expiringSoon = cafes.filter((c) => { const d = c.days_remaining ?? 0; return d > 0 && d <= 7; });
  const expiredCafes = cafes.filter((c) => (c.days_remaining ?? 0) <= 0 && c.plan_tier !== undefined);

  const setupIncomplete = cafes.filter((c) => {
    const ageDays = (Date.now() - new Date(c.created_at).getTime()) / 86400000;
    return ageDays <= 30 && c.user_count <= 1;
  });

  // Plan tier breakdown
  const tierCounts: Record<string, number> = {};
  for (const c of cafes) {
    tierCounts[c.plan_tier] = (tierCounts[c.plan_tier] || 0) + 1;
  }
  const activeCafes = cafes.filter((c) => c.is_active).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <div className="flex items-center gap-3 text-ink-soft">
          <Loader2 size={22} className="animate-spin text-saffron" />
          <span className="text-sm font-medium font-jakarta">Loading platform data…</span>
        </div>
      </div>
    );
  }

  if (loadError && !summary) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <div className="w-full max-w-md px-4">
          <LoadError message={loadError} onRetry={load} />
        </div>
      </div>
    );
  }

  const avgOrderValue = money(summary?.avg_order_value || 0);

  const kpiCards = [
    {
      label: 'Total Revenue',
      value: <PriceTag amount={money(summary?.total_revenue || 0)} className="text-2xl font-bold text-ink" />,
      icon: DollarSign, iconBg: 'bg-saffron-light', iconColor: 'text-saffron', borderColor: 'border-l-saffron', sub: 'Across all cafes',
    },
    {
      label: 'Paid Revenue',
      value: <PriceTag amount={money(summary?.paid_revenue || 0)} className="text-2xl font-bold text-ink" />,
      icon: TrendingUp, iconBg: 'bg-forest/10', iconColor: 'text-forest', borderColor: 'border-l-forest', sub: 'Settled payments',
    },
    {
      label: 'Total Orders',
      value: <span className="text-2xl font-bold text-ink">{(summary?.total_orders || 0).toLocaleString()}</span>,
      icon: Package, iconBg: 'bg-turmeric/10', iconColor: 'text-turmeric', borderColor: 'border-l-turmeric', sub: 'Platform-wide',
    },
    {
      label: 'Customers',
      value: <span className="text-2xl font-bold text-ink">{(summary?.customers || 0).toLocaleString()}</span>,
      icon: Users, iconBg: 'bg-saffron-light', iconColor: 'text-saffron', borderColor: 'border-l-saffron', sub: 'Unique guests',
    },
    {
      label: 'Reviews',
      value: <span className="text-2xl font-bold text-ink">{(summary?.reviews || 0).toLocaleString()}</span>,
      icon: Star, iconBg: 'bg-crimson/10', iconColor: 'text-crimson', borderColor: 'border-l-crimson', sub: 'Total submitted',
    },
  ];

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center">
            <Shield size={18} className="text-saffron" />
          </div>
          <div>
            <h1 className="font-fraunces text-2xl font-bold text-ink leading-tight">Platform Overview</h1>
            <p className="text-ink-soft text-sm mt-0.5 font-jakarta">Monitor all cafes on Swad Link</p>
          </div>
        </div>
      </div>

      <div className="px-5 md:px-8 py-7 space-y-8 max-w-7xl">

        {/* Alerts strip */}
        {(pendingRequests.length > 0 || expiringSoon.length > 0 || expiredCafes.length > 0) && (
          <div className="flex flex-col gap-2">
            {pendingRequests.length > 0 && (
              <button
                onClick={() => router.push('/super-admin/cafes')}
                className="flex items-center gap-3 px-4 py-3 rounded-xl border border-saffron/30 bg-saffron-light text-left w-full hover:border-saffron transition-colors"
              >
                <Clock size={15} className="text-saffron shrink-0" />
                <p className="text-sm font-semibold text-ink">
                  {pendingRequests.length} pending cafe request{pendingRequests.length > 1 ? 's' : ''} awaiting review
                </p>
                <span className="ml-auto text-xs text-saffron font-bold">Review →</span>
              </button>
            )}
            {expiringSoon.length > 0 && (
              <button
                onClick={() => router.push('/super-admin/subscriptions')}
                className="flex items-center gap-3 px-4 py-3 rounded-xl border border-orange-200 bg-orange-50 text-left w-full hover:border-orange-300 transition-colors"
              >
                <AlertTriangle size={15} className="text-orange-500 shrink-0" />
                <p className="text-sm font-semibold text-ink">
                  {expiringSoon.length} cafe{expiringSoon.length > 1 ? 's' : ''} expiring within 7 days
                </p>
                <span className="ml-auto text-xs text-orange-500 font-bold">Manage →</span>
              </button>
            )}
            {expiredCafes.length > 0 && (
              <button
                onClick={() => router.push('/super-admin/subscriptions')}
                className="flex items-center gap-3 px-4 py-3 rounded-xl border border-crimson/20 bg-crimson-light text-left w-full hover:border-crimson/40 transition-colors"
              >
                <XCircle size={15} className="text-crimson shrink-0" />
                <p className="text-sm font-semibold text-ink">
                  {expiredCafes.length} cafe{expiredCafes.length > 1 ? 's have' : ' has'} expired — currently inactive
                </p>
                <span className="ml-auto text-xs text-crimson font-bold">Recharge →</span>
              </button>
            )}
          </div>
        )}

        {/* KPI Cards */}
        <div>
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Platform Metrics</p>
            <div className="flex bg-paper-dark p-1 rounded-lg border border-border">
              {([['today', 'Today'], ['7d', '7 Days'], ['30d', '30 Days'], ['all', 'All Time']] as const).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setPeriod(val)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${period === val ? 'bg-paper shadow-sm text-ink' : 'text-ink-soft hover:text-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {kpiCards.map((card) => (
              <div key={card.label}
                className={`bg-paper rounded-2xl border border-border border-l-4 ${card.borderColor} shadow-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated`}>
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center`}>
                    <card.icon size={18} className={card.iconColor} />
                  </div>
                </div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-1">{card.label}</p>
                <div className="font-jakarta">{card.value}</div>
                {card.sub && <p className="text-[11px] text-ink-soft/70 mt-1 font-jakarta">{card.sub}</p>}
              </div>
            ))}
          </div>
        </div>

        {/* Avg order value */}
        {avgOrderValue > 0 && (
          <div className="bg-paper rounded-2xl border border-border shadow-card p-5 flex items-center gap-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated">
            <div className="w-12 h-12 rounded-xl bg-forest/10 flex items-center justify-center shrink-0">
              <TrendingUp size={20} className="text-forest" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Avg Order Value</p>
              <PriceTag amount={avgOrderValue} className="text-xl font-bold text-ink font-jakarta" />
              <p className="text-xs text-ink-soft mt-0.5 font-jakarta">Per order across the platform</p>
            </div>
          </div>
        )}

        {/* Cafe fleet overview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Access overview */}
          <div className="bg-paper rounded-2xl border border-border shadow-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl bg-saffron/10 flex items-center justify-center">
                <Zap size={15} className="text-saffron" />
              </div>
              <div>
                <h2 className="font-fraunces font-bold text-ink text-base">Access Overview</h2>
                <p className="text-[11px] text-ink-soft font-jakarta">{cafes.length} total cafes · {activeCafes} active</p>
              </div>
            </div>
            {cafes.length === 0 ? (
              <p className="text-sm text-ink-soft font-jakarta">No cafes registered yet.</p>
            ) : (
              <div className="space-y-3">
                {[
                  { label: 'Trial', count: cafes.filter((c) => c.plan_tier === 'trial').length, bar: 'bg-turmeric' },
                  { label: 'Active', count: activeCafes, bar: 'bg-forest' },
                  { label: 'Expired', count: expiredCafes.length, bar: 'bg-crimson' },
                  { label: 'Inactive', count: cafes.filter((c) => !c.is_active).length, bar: 'bg-paper-dark' },
                ].map((item) => {
                  const pct = cafes.length > 0 ? Math.round((item.count / cafes.length) * 100) : 0;
                  return (
                    <div key={item.label}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-ink">{item.label}</span>
                          <span className="text-xs text-ink-soft">{item.count} cafe{item.count === 1 ? '' : 's'}</span>
                        </div>
                        <span className="text-xs font-semibold text-ink">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-paper-dark overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${item.bar}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <button
              onClick={() => router.push('/super-admin/subscriptions')}
              className="mt-4 text-xs font-semibold text-saffron hover:underline"
            >
              Manage access →
            </button>
          </div>

          {/* Quick links */}
          <div className="bg-paper rounded-2xl border border-border shadow-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl bg-forest/10 flex items-center justify-center">
                <Building2 size={15} className="text-forest" />
              </div>
              <div>
                <h2 className="font-fraunces font-bold text-ink text-base">Quick Actions</h2>
                <p className="text-[11px] text-ink-soft font-jakarta">Jump to management tasks</p>
              </div>
            </div>
            <div className="space-y-2">
              {[
                { label: 'Review Pending Requests', sub: `${pendingRequests.length} awaiting`, path: '/super-admin/cafes', icon: Clock, color: 'text-saffron', bg: 'bg-saffron/10' },
                { label: 'Manage Subscriptions', sub: `${expiringSoon.length} expiring soon`, path: '/super-admin/subscriptions', icon: WalletCards, color: 'text-forest', bg: 'bg-forest/10' },
                { label: 'All Users', sub: 'Search & filter platform users', path: '/super-admin/users', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
                { label: 'Platform Activity', sub: 'Audit log of all actions', path: '/super-admin/activity', icon: Shield, color: 'text-purple-600', bg: 'bg-purple-50' },
              ].map((item) => (
                <button key={item.path} onClick={() => router.push(item.path)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-paper-dark transition-colors text-left">
                  <div className={`w-8 h-8 rounded-xl ${item.bg} flex items-center justify-center shrink-0`}>
                    <item.icon size={15} className={item.color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-ink leading-tight">{item.label}</p>
                    <p className="text-xs text-ink-soft">{item.sub}</p>
                  </div>
                  <span className="text-ink-soft/40 text-sm">→</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Cafe activation funnel */}
        {setupIncomplete.length > 0 && (
          <div className="rounded-2xl border border-turmeric/30 bg-turmeric/5 overflow-hidden">
            <button
              onClick={() => setSetupOpen((v) => !v)}
              className="w-full flex items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-turmeric/15 flex items-center justify-center shrink-0">
                  <Zap size={15} className="text-turmeric" />
                </div>
                <div>
                  <p className="text-sm font-bold text-ink">
                    {setupIncomplete.length} new cafe{setupIncomplete.length > 1 ? 's' : ''} may need onboarding help
                  </p>
                  <p className="text-xs text-ink-soft">Registered in the last 30 days with no staff added yet</p>
                </div>
              </div>
              {setupOpen ? <ChevronUp size={16} className="text-ink-soft shrink-0" /> : <ChevronDown size={16} className="text-ink-soft shrink-0" />}
            </button>
            {setupOpen && (
              <div className="border-t border-turmeric/20 divide-y divide-turmeric/10">
                {setupIncomplete.map((cafe) => (
                  <div key={cafe.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="w-8 h-8 rounded-xl bg-paper flex items-center justify-center shrink-0 border border-border">
                      <Building2 size={14} className="text-ink-soft" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{cafe.name}</p>
                      <p className="text-xs text-ink-soft">{cafe.owner_email || cafe.owner_name || '—'} · {cafe.user_count} user{cafe.user_count !== 1 ? 's' : ''}</p>
                    </div>
                    <div className="text-xs text-ink-soft flex items-center gap-1 shrink-0">
                      <Clock size={11} />
                      {Math.floor((Date.now() - new Date(cafe.created_at).getTime()) / 86400000)}d ago
                    </div>
                    <button
                      onClick={() => router.push(`/super-admin/cafes/${cafe.id}`)}
                      className="text-xs font-semibold text-saffron hover:underline shrink-0"
                    >
                      View →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Recent pending requests */}
        {pendingRequests.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">Pending Requests</p>
              <button onClick={() => router.push('/super-admin/cafes')} className="text-xs font-semibold text-saffron hover:underline">
                View all →
              </button>
            </div>
            <div className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
              <div className="divide-y divide-border">
                {pendingRequests.slice(0, 5).map((req) => (
                  <div key={req.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center shrink-0">
                      <Building2 size={16} className="text-saffron" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{req.cafe_name}</p>
                      <p className="text-xs text-ink-soft truncate">{req.owner_name} · {req.owner_email}</p>
                    </div>
                    <div className="text-xs text-ink-soft flex items-center gap-1 shrink-0">
                      <Clock size={11} />
                      {formatShortDate(req.created_at)}
                    </div>
                  </div>
                ))}
              </div>
              {pendingRequests.length > 5 && (
                <div className="px-5 py-2.5 border-t border-border bg-paper-dark">
                  <p className="text-xs text-ink-soft font-jakarta">+{pendingRequests.length - 5} more pending</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
