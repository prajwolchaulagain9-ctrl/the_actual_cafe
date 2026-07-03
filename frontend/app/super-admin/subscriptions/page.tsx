'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Building2, CheckCircle2, Clock, Loader2, RefreshCw,
  Search, WalletCards, XCircle, Zap,
} from 'lucide-react';
import { listCafes, rechargeCafe, type CafeListItem } from '@/lib/services/cafeService';

type ErrorShape = { response?: { data?: { error?: { message?: string }; detail?: { message?: string } } } };

const PLAN_COLORS: Record<string, string> = {
  trial: 'bg-turmeric-light text-turmeric border-turmeric/30',
  starter: 'bg-blue-50 text-blue-700 border-blue-200',
  growth: 'bg-forest/10 text-forest border-forest/30',
  business: 'bg-saffron/10 text-saffron border-saffron/30',
};

function urgencyLabel(days: number | null): { label: string; cls: string; rowCls: string } {
  const d = days ?? 0;
  if (d <= 0) return { label: 'Expired', cls: 'bg-crimson-light text-crimson border-crimson/30', rowCls: 'bg-crimson-light/30' };
  if (d <= 3) return { label: `${d}d left`, cls: 'bg-crimson-light text-crimson border-crimson/30', rowCls: 'bg-crimson-light/20' };
  if (d <= 7) return { label: `${d}d left`, cls: 'bg-orange-50 text-orange-600 border-orange-200', rowCls: 'bg-orange-50/50' };
  if (d <= 14) return { label: `${d}d left`, cls: 'bg-turmeric-light text-turmeric border-turmeric/30', rowCls: '' };
  return { label: `${d}d left`, cls: 'bg-forest/10 text-forest border-forest/30', rowCls: '' };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function SubscriptionsPage() {
  const [cafes, setCafes] = useState<CafeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterTier, setFilterTier] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Inline recharge
  const [rechargeTarget, setRechargeTarget] = useState<CafeListItem | null>(null);
  const [rechargeDays, setRechargeDays] = useState('30');
  const [rechargeTier, setRechargeTier] = useState('growth');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setCafes(await listCafes());
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || 'Failed to load cafes.');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const sorted = useMemo(() => {
    return [...cafes].sort((a, b) => {
      const da = a.days_remaining ?? 0;
      const db2 = b.days_remaining ?? 0;
      return da - db2; // expired first, then by ascending days
    });
  }, [cafes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((c) => {
      if (filterTier && c.plan_tier !== filterTier) return false;
      if (q && !c.name.toLowerCase().includes(q) && !(c.owner_email ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sorted, search, filterTier]);

  // Summary stats
  const summary = useMemo(() => {
    const expired = cafes.filter((c) => (c.days_remaining ?? 0) <= 0).length;
    const expiring7 = cafes.filter((c) => { const d = c.days_remaining ?? 0; return d > 0 && d <= 7; }).length;
    const trials = cafes.filter((c) => c.plan_tier === 'trial').length;
    const active = cafes.filter((c) => c.is_active).length;
    return { total: cafes.length, active, trials, expiring7, expired };
  }, [cafes]);

  const handleRecharge = async () => {
    if (!rechargeTarget) return;
    const days = Number(rechargeDays);
    if (!Number.isFinite(days) || days <= 0) { setError('Enter valid days.'); return; }
    setActionLoading(`recharge-${rechargeTarget.id}`);
    setError(null);
    try {
      const updated = await rechargeCafe(rechargeTarget.id, { days, tier: rechargeTier });
      setCafes((prev) => prev.map((c) => c.id === updated.id ? updated : c));
      setRechargeTarget(null);
      setRechargeDays('30');
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || 'Recharge failed.');
    } finally { setActionLoading(null); }
  };

  const summaryCards = [
    { label: 'Total Cafes', value: summary.total, icon: Building2, bg: 'bg-saffron/10', color: 'text-saffron', border: 'border-l-saffron' },
    { label: 'Active', value: summary.active, icon: CheckCircle2, bg: 'bg-forest/10', color: 'text-forest', border: 'border-l-forest' },
    { label: 'On Trial', value: summary.trials, icon: Zap, bg: 'bg-turmeric/10', color: 'text-turmeric', border: 'border-l-turmeric' },
    { label: 'Expiring ≤ 7d', value: summary.expiring7, icon: AlertTriangle, bg: 'bg-orange-50', color: 'text-orange-500', border: 'border-l-orange-400' },
    { label: 'Expired', value: summary.expired, icon: XCircle, bg: 'bg-crimson/10', color: 'text-crimson', border: 'border-l-crimson' },
  ];

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center">
              <WalletCards size={18} className="text-saffron" />
            </div>
            <div>
              <h1 className="font-fraunces text-2xl font-bold text-ink leading-tight">Subscriptions</h1>
              <p className="text-ink-soft text-sm mt-0.5 font-jakarta">Manage cafe plans, expiry, and recharges</p>
            </div>
          </div>
          <button onClick={load} disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-semibold text-ink hover:bg-paper-dark transition-colors disabled:opacity-60">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      <div className="px-5 md:px-8 py-7 max-w-7xl space-y-7">

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {summaryCards.map((card) => (
            <div key={card.label}
              className={`bg-paper rounded-2xl border border-border border-l-4 ${card.border} shadow-card p-4 hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200`}>
              <div className={`w-8 h-8 rounded-xl ${card.bg} flex items-center justify-center mb-3`}>
                <card.icon size={16} className={card.color} />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-1">{card.label}</p>
              <p className="text-2xl font-bold text-ink font-jakarta">{card.value}</p>
            </div>
          ))}
        </div>

        {/* Expiring soon alert */}
        {summary.expiring7 > 0 && (
          <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl border border-orange-200 bg-orange-50">
            <AlertTriangle size={16} className="text-orange-500 shrink-0 mt-0.5" />
            <p className="text-sm text-orange-700 font-jakarta">
              <strong>{summary.expiring7} cafe{summary.expiring7 > 1 ? 's' : ''}</strong> will expire within 7 days. Recharge them below to keep them active.
            </p>
          </div>
        )}
        {summary.expired > 0 && (
          <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl border border-crimson/20 bg-crimson-light">
            <XCircle size={16} className="text-crimson shrink-0 mt-0.5" />
            <p className="text-sm text-crimson font-jakarta">
              <strong>{summary.expired} cafe{summary.expired > 1 ? 's' : ''}</strong> have expired plans and are currently inactive.
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-crimson/20 bg-crimson-light px-4 py-3 text-sm text-crimson">{error}</div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft/60" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cafes…"
              className="h-10 w-64 pl-9 pr-3 rounded-xl border border-border text-sm outline-none focus:border-saffron bg-paper" />
          </div>
          <div className="flex gap-1.5 bg-paper-dark rounded-xl p-1 border border-border">
            {['', 'trial', 'starter', 'growth', 'business'].map((t) => (
              <button key={t} onClick={() => setFilterTier(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${filterTier === t ? 'bg-saffron text-white' : 'text-ink-soft hover:text-ink'}`}>
                {t === '' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-20 flex justify-center text-saffron"><Loader2 size={26} className="animate-spin" /></div>
        ) : (
          <div className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-14 text-center text-ink-soft">
                <Building2 size={30} className="mx-auto mb-3 opacity-30" />
                <p className="font-semibold text-ink">No cafes found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-paper-dark border-b border-border">
                    <tr>
                      {['Cafe', 'Owner', 'Tier', 'Status', 'Expires', 'Days Left', 'Actions'].map((h) => (
                        <th key={h} className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((cafe) => {
                      const urg = urgencyLabel(cafe.days_remaining);
                      return (
                        <tr key={cafe.id} className={`transition-colors hover:bg-paper-dark/40 ${urg.rowCls}`}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-ink">{cafe.name}</p>
                            <p className="text-xs text-ink-soft font-mono">{cafe.slug}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-ink text-sm">{cafe.owner_name || '—'}</p>
                            <p className="text-xs text-ink-soft">{cafe.owner_email || ''}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${PLAN_COLORS[cafe.plan_tier] ?? 'bg-paper-dark text-ink-soft border-border'}`}>
                              {cafe.plan_tier.charAt(0).toUpperCase() + cafe.plan_tier.slice(1)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${cafe.is_active ? 'text-forest' : 'text-crimson'}`}>
                              {cafe.is_active ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                              {cafe.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-soft">
                            {cafe.plan_expires_at ? (
                              <span className="flex items-center gap-1"><Clock size={12} />{formatDate(cafe.plan_expires_at)}</span>
                            ) : '—'}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${urg.cls}`}>
                              {urg.label}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => { setRechargeTarget(cafe); setRechargeDays('30'); setRechargeTier(cafe.plan_tier || 'growth'); }}
                              disabled={actionLoading === `recharge-${cafe.id}`}
                              className="min-h-8 rounded-lg border border-forest/30 px-2.5 text-xs font-semibold text-forest flex items-center gap-1 hover:bg-forest-light transition-colors disabled:opacity-60"
                            >
                              {actionLoading === `recharge-${cafe.id}` ? <Loader2 size={12} className="animate-spin" /> : <WalletCards size={12} />} Recharge
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="px-4 py-3 border-t border-border bg-paper-dark">
                  <p className="text-xs text-ink-soft font-jakarta">Showing {filtered.length} of {cafes.length} cafes · sorted by urgency</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Recharge modal */}
      {rechargeTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-xl border border-border p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-ink">Recharge {rechargeTarget.name}</h2>
            <p className="mt-1.5 text-sm text-ink-soft">Add days and set the plan tier. Recharging reactivates the cafe automatically.</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {['30', '60', '90'].map((days) => (
                <button key={days} type="button" onClick={() => setRechargeDays(days)}
                  className={`min-h-10 rounded-lg border px-3 text-sm font-semibold ${rechargeDays === days ? 'border-forest bg-forest text-white' : 'border-border text-ink hover:bg-paper-dark'}`}>
                  {days} days
                </button>
              ))}
            </div>
            <label className="mt-4 block text-xs font-bold text-ink-soft uppercase tracking-wide">Custom days</label>
            <input type="number" min="1" max="3650" value={rechargeDays} onChange={(e) => setRechargeDays(e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-border px-3 outline-none focus:border-forest text-sm" />
            <label className="mt-4 block text-xs font-bold text-ink-soft uppercase tracking-wide">Tier</label>
            <select value={rechargeTier} onChange={(e) => setRechargeTier(e.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-border px-3 outline-none focus:border-forest text-sm bg-paper">
              <option value="trial">Trial</option>
              <option value="starter">Starter</option>
              <option value="growth">Growth</option>
              <option value="business">Business</option>
            </select>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setRechargeTarget(null)} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button onClick={handleRecharge} disabled={actionLoading === `recharge-${rechargeTarget.id}`}
                className="min-h-10 rounded-lg bg-forest px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60 hover:bg-forest-dark transition-colors">
                {actionLoading === `recharge-${rechargeTarget.id}` ? <Loader2 size={16} className="animate-spin" /> : <WalletCards size={16} />} Recharge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
