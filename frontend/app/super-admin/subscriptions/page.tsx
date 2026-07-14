'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Building2, CheckCircle2, Clock, Loader2, RefreshCw,
  Search, WalletCards, XCircle, Zap,
} from 'lucide-react';
import { listCafes, rechargeCafe, type CafeListItem } from '@/lib/services/cafeService';
import ManagePlanModal from '@/components/shared/ManagePlanModal';
import { PLAN_CHIP_COLORS, apiErrorMessage, formatShortDate, planLabel } from '@/lib/display';


function urgencyLabel(days: number | null): { label: string; cls: string; rowCls: string } {
  const d = days ?? 0;
  if (d <= 0)  return { label: 'Expired',    cls: 'bg-crimson-light text-crimson border-crimson/30',    rowCls: 'bg-crimson-light/30' };
  if (d <= 3)  return { label: `${d}d left`, cls: 'bg-crimson-light text-crimson border-crimson/30',    rowCls: 'bg-crimson-light/20' };
  if (d <= 7)  return { label: `${d}d left`, cls: 'bg-orange-50 text-orange-600 border-orange-200',     rowCls: 'bg-orange-50/50' };
  if (d <= 14) return { label: `${d}d left`, cls: 'bg-turmeric-light text-turmeric border-turmeric/30', rowCls: '' };
  return       { label: `${d}d left`,        cls: 'bg-forest/10 text-forest border-forest/30',           rowCls: '' };
}


export default function SubscriptionsPage() {
  const [cafes, setCafes] = useState<CafeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'trial' | 'active' | 'expired' | 'inactive'>('all');
  const [managingCafe, setManagingCafe] = useState<CafeListItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResult, setBulkResult] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCafes(await listCafes());
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load cafes.'));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleBulkExtend = async () => {
    if (selectedIds.size === 0) return;
    setBulkLoading(true);
    setBulkResult(null);
    let ok = 0; let fail = 0;
    for (const id of Array.from(selectedIds)) {
      try {
        const updated = await rechargeCafe(id, { days: 30 });
        setCafes((prev) => prev.map((c) => c.id === updated.id ? updated : c));
        ok++;
      } catch { fail++; }
    }
    setBulkLoading(false);
    setSelectedIds(new Set());
    setBulkResult(fail === 0 ? `Extended ${ok} cafe${ok > 1 ? 's' : ''} by 30 days.` : `${ok} extended, ${fail} failed.`);
  };

  const sorted = useMemo(
    () => [...cafes].sort((a, b) => (a.days_remaining ?? 0) - (b.days_remaining ?? 0)),
    [cafes],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((c) => {
      if (filterStatus === 'trial' && c.plan_tier !== 'trial') return false;
      if (filterStatus === 'active' && !c.is_active) return false;
      if (filterStatus === 'expired' && (c.days_remaining ?? 1) > 0) return false;
      if (filterStatus === 'inactive' && c.is_active) return false;
      if (q && !c.name.toLowerCase().includes(q) && !(c.owner_email ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sorted, search, filterStatus]);

  const summary = useMemo(() => {
    const expired   = cafes.filter((c) => (c.days_remaining ?? 0) <= 0).length;
    const expiring7 = cafes.filter((c) => { const d = c.days_remaining ?? 0; return d > 0 && d <= 7; }).length;
    const trials    = cafes.filter((c) => c.plan_tier === 'trial').length;
    const active    = cafes.filter((c) => c.is_active).length;
    const limited   = cafes.filter((c) => c.max_tables != null || c.max_branches != null).length;

    return { total: cafes.length, active, trials, expiring7, expired, limited };
  }, [cafes]);

  const summaryCards = [
    { label: 'Total Cafes',     value: summary.total,     icon: WalletCards,   bg: 'bg-saffron/10',  color: 'text-saffron',      border: 'border-l-saffron' },
    { label: 'Active',          value: summary.active,    icon: CheckCircle2,  bg: 'bg-forest/10',    color: 'text-forest',       border: 'border-l-forest' },
    { label: 'On Trial',        value: summary.trials,    icon: Zap,           bg: 'bg-turmeric/10',  color: 'text-turmeric',     border: 'border-l-turmeric' },
    { label: 'Expiring ≤ 7d',   value: summary.expiring7, icon: AlertTriangle, bg: 'bg-orange-50',    color: 'text-orange-500',   border: 'border-l-orange-400' },
    { label: 'Custom Limits',   value: summary.limited,   icon: XCircle,       bg: 'bg-crimson/10',   color: 'text-crimson',      border: 'border-l-crimson' },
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
              <p className="text-ink-soft text-sm mt-0.5 font-jakarta">Manage cafe access, expiry, and recharges</p>
            </div>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-semibold text-ink hover:bg-paper-dark transition-colors disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      <div className="px-5 md:px-8 py-7 max-w-7xl space-y-7">

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {summaryCards.map((card) => (
            <div
              key={card.label}
              className={`bg-paper rounded-2xl border border-border border-l-4 ${card.border} shadow-card p-4 hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200`}
            >
              <div className={`w-8 h-8 rounded-xl ${card.bg} flex items-center justify-center mb-3`}>
                <card.icon size={16} className={card.color} />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-1">{card.label}</p>
              <p className="text-2xl font-bold text-ink font-jakarta">{card.value}</p>
            </div>
          ))}
        </div>

        {/* Alert banners */}
        {summary.expiring7 > 0 && (
          <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl border border-orange-200 bg-orange-50">
            <AlertTriangle size={16} className="text-orange-500 shrink-0 mt-0.5" />
            <p className="text-sm text-orange-700 font-jakarta">
              <strong>{summary.expiring7} cafe{summary.expiring7 > 1 ? 's' : ''}</strong> will expire within 7 days. Click <strong>Renew Access</strong> to recharge.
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
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cafes…"
              className="h-10 w-64 pl-9 pr-3 rounded-xl border border-border text-sm outline-none focus:border-saffron bg-paper"
            />
          </div>
          <div className="flex gap-1 bg-paper-dark rounded-xl p-1 border border-border">
            {([['all', 'All'], ['trial', 'Trial'], ['active', 'Active'], ['expired', 'Expired'], ['inactive', 'Inactive']] as const).map(([value, label]) => (
              <button
                key={value}
                onClick={() => setFilterStatus(value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filterStatus === value ? 'bg-saffron text-white' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {bulkResult && (
          <div className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-jakarta ${bulkResult.includes('failed') ? 'border-crimson/20 bg-crimson-light text-crimson' : 'border-forest/20 bg-forest/5 text-forest'}`}>
            <CheckCircle2 size={15} /> {bulkResult}
            <button onClick={() => setBulkResult(null)} className="ml-auto text-xs underline">Dismiss</button>
          </div>
        )}

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-saffron/30 bg-saffron/5">
            <span className="text-sm font-semibold text-ink font-jakarta">{selectedIds.size} selected</span>
            <button
              onClick={handleBulkExtend}
              disabled={bulkLoading}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest text-white text-xs font-semibold hover:bg-forest-dark transition-colors disabled:opacity-60"
            >
              {bulkLoading ? <Loader2 size={13} className="animate-spin" /> : <Clock size={13} />}
              Extend by 30 days
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-ink-soft hover:text-ink underline transition-colors"
            >
              Clear selection
            </button>
          </div>
        )}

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
                      <th className="px-4 py-3 w-10">
                        <input
                          type="checkbox"
                          checked={filtered.length > 0 && filtered.every((c) => selectedIds.has(c.id))}
                          onChange={(e) => setSelectedIds(e.target.checked ? new Set(filtered.map((c) => c.id)) : new Set())}
                          className="rounded border-border"
                        />
                      </th>
                      {['Cafe', 'Owner', 'Tier', 'Status', 'Expires', 'Days Left', 'Actions'].map((h) => (
                        <th key={h} className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((cafe) => {
                      const urg = urgencyLabel(cafe.days_remaining);
                      const checked = selectedIds.has(cafe.id);
                      return (
                        <tr key={cafe.id} className={`transition-colors hover:bg-paper-dark/40 ${urg.rowCls} ${checked ? 'bg-saffron/5' : ''}`}>
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => setSelectedIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(cafe.id); else next.delete(cafe.id);
                                return next;
                              })}
                              className="rounded border-border"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-ink">{cafe.name}</p>
                            <p className="text-xs text-ink-soft font-mono">{cafe.slug}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-ink text-sm">{cafe.owner_name || '—'}</p>
                            <p className="text-xs text-ink-soft">{cafe.owner_email || ''}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${PLAN_CHIP_COLORS[cafe.plan_tier] ?? 'bg-paper-dark text-ink-soft border-border'}`}>
                              {planLabel(cafe.plan_tier)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${cafe.is_active ? 'text-forest' : 'text-crimson'}`}>
                              {cafe.is_active ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                              {cafe.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-soft">
                            {cafe.plan_expires_at
                              ? <span className="flex items-center gap-1"><Clock size={12} />{formatShortDate(cafe.plan_expires_at)}</span>
                              : '—'
                            }
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${urg.cls}`}>
                              {urg.label}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => setManagingCafe(cafe)}
                              className="min-h-8 rounded-lg border border-saffron/30 px-3 text-xs font-semibold text-saffron flex items-center gap-1.5 hover:bg-saffron/5 transition-colors"
                            >
                              <WalletCards size={12} /> Renew Access
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="px-4 py-3 border-t border-border bg-paper-dark">
                  <p className="text-xs text-ink-soft font-jakarta">
                    Showing {filtered.length} of {cafes.length} cafes · sorted by urgency
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Renew Access Modal */}
      {managingCafe && (
        <ManagePlanModal
          cafe={managingCafe}
          onClose={() => setManagingCafe(null)}
          onSaved={(updated) => {
            setCafes((prev) => prev.map((c) => c.id === updated.id ? updated : c));
            setManagingCafe(null);
          }}
        />
      )}
    </div>
  );
}
