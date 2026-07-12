'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertCircle, CheckCircle2, ChevronDown, ChevronUp,
  Clock, Download, Filter, Loader2, RefreshCw, XCircle,
} from 'lucide-react';
import { getPlatformActivity, type PlatformAuditEntry } from '@/lib/services/reportService';
import { downloadTextFile } from '@/lib/export';

const ACTION_GROUPS: { label: string; prefix: string; color: string }[] = [
  { label: 'Cafe', prefix: 'cafe.', color: 'text-saffron' },
  { label: 'Auth', prefix: 'auth.', color: 'text-forest' },
  { label: 'Order', prefix: 'order.', color: 'text-turmeric' },
  { label: 'Menu', prefix: 'menu.', color: 'text-purple-600' },
  { label: 'Staff', prefix: 'staff.', color: 'text-blue-600' },
];

function actionColor(action: string): string {
  for (const g of ACTION_GROUPS) {
    if (action.startsWith(g.prefix)) return g.color;
  }
  return 'text-ink-soft';
}

function actionLabel(action: string): string {
  // "cafe.request_approved" → "Request Approved"
  const parts = action.split('.');
  const last = parts[parts.length - 1];
  return last.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function actionCategory(action: string): string {
  const parts = action.split('.');
  return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function RelativeTime({ iso }: { iso: string }) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return <span>just now</span>;
  if (mins < 60) return <span>{mins}m ago</span>;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return <span>{hrs}h ago</span>;
  return <span>{Math.floor(hrs / 24)}d ago</span>;
}

function ExpandableJson({ data }: { data: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(data);
  if (entries.length === 0) return null;
  return (
    <div className="mt-1">
      <button onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-[11px] text-ink-soft/60 hover:text-ink-soft transition-colors">
        {open ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
        {open ? 'Hide' : `Show ${entries.length} field${entries.length > 1 ? 's' : ''}`}
      </button>
      {open && (
        <div className="mt-1 rounded-lg bg-paper-dark border border-border px-3 py-2 text-[11px] font-mono text-ink-soft space-y-0.5">
          {entries.map(([k, v]) => (
            <div key={k}><span className="text-saffron">{k}</span>: {JSON.stringify(v)}</div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PlatformActivityPage() {
  const [entries, setEntries] = useState<PlatformAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterAction, setFilterAction] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loadMore, setLoadMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const LIMIT = 60;

  const fetchEntries = async (off = 0, replace = true) => {
    if (off === 0) setLoading(true); else setLoadMore(true);
    setError(null);
    try {
      const data = await getPlatformActivity({ limit: LIMIT, offset: off });
      if (replace) {
        setEntries(data);
      } else {
        setEntries((prev) => [...prev, ...data]);
      }
      setHasMore(data.length === LIMIT);
      setOffset(off);
    } catch {
      setError('Failed to load activity log.');
    } finally {
      setLoading(false);
      setLoadMore(false);
    }
  };

  useEffect(() => { fetchEntries(0, true); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromTs = dateFrom ? new Date(dateFrom).getTime() : null;
    const toTs = dateTo ? new Date(dateTo + 'T23:59:59').getTime() : null;
    return entries.filter((e) => {
      if (filterAction && !e.action.startsWith(filterAction)) return false;
      if (q) {
        const hay = [e.action, e.actor_name, e.actor_email, e.resource_type, e.resource_id].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const ts = new Date(e.created_at).getTime();
      if (fromTs && ts < fromTs) return false;
      if (toTs && ts > toTs) return false;
      return true;
    });
  }, [entries, filterAction, search, dateFrom, dateTo]);

  const distinctCategories = useMemo(() => {
    const cats = new Set(entries.map((e) => e.action.split('.')[0]));
    return Array.from(cats).sort();
  }, [entries]);

  const handleExportCsv = () => {
    const header = 'Time,Category,Action,Actor Name,Actor Email,Actor Role,Resource Type,Resource ID,Status';
    const rows = filtered.map((e) => [
      e.created_at,
      actionCategory(e.action),
      e.action,
      e.actor_name ?? '',
      e.actor_email ?? '',
      e.actor_role ?? '',
      e.resource_type ?? '',
      e.resource_id ?? '',
      e.status,
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
    downloadTextFile('platform-activity.csv', [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center">
              <Activity size={18} className="text-saffron" />
            </div>
            <div>
              <h1 className="font-fraunces text-2xl font-bold text-ink leading-tight">Platform Activity</h1>
              <p className="text-ink-soft text-sm mt-0.5 font-jakarta">Audit log of all platform actions</p>
            </div>
          </div>
          <button onClick={() => fetchEntries(0, true)} disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-semibold text-ink hover:bg-paper-dark transition-colors disabled:opacity-60">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      <div className="px-5 md:px-8 py-7 max-w-6xl space-y-5">
        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-crimson/20 bg-crimson-light text-crimson text-sm">
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 bg-paper-dark rounded-xl px-3 py-1.5 border border-border">
            <Filter size={13} className="text-ink-soft" />
            <span className="text-xs text-ink-soft font-semibold">Category:</span>
            <select value={filterAction} onChange={(e) => setFilterAction(e.target.value)}
              className="text-xs font-semibold text-ink bg-transparent outline-none cursor-pointer">
              <option value="">All</option>
              {distinctCategories.map((cat) => (
                <option key={cat} value={`${cat}.`}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>
              ))}
            </select>
          </div>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor, action, resource…"
            className="h-9 w-64 px-3 rounded-xl border border-border text-sm outline-none focus:border-saffron bg-paper" />
          <div className="flex items-center gap-2 bg-paper-dark rounded-xl px-3 py-1.5 border border-border">
            <Clock size={13} className="text-ink-soft" />
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              className="text-xs font-semibold text-ink bg-transparent outline-none cursor-pointer" />
            <span className="text-ink-soft text-xs">–</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
              className="text-xs font-semibold text-ink bg-transparent outline-none cursor-pointer" />
          </div>
          {(filterAction || search || dateFrom || dateTo) && (
            <button onClick={() => { setFilterAction(''); setSearch(''); setDateFrom(''); setDateTo(''); }}
              className="text-xs text-ink-soft hover:text-ink underline transition-colors">Clear filters</button>
          )}
          <button
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border text-xs font-semibold text-ink hover:bg-paper-dark transition-colors disabled:opacity-50"
          >
            <Download size={13} /> Export CSV
          </button>
        </div>

        {/* Activity Feed */}
        {loading ? (
          <div className="py-20 flex justify-center text-saffron"><Loader2 size={26} className="animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <div className="py-14 text-center text-ink-soft">
            <Activity size={30} className="mx-auto mb-3 opacity-30" />
            <p className="font-semibold text-ink">No activity found</p>
            <p className="text-sm mt-1">Try adjusting the filters.</p>
          </div>
        ) : (
          <div className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-paper-dark border-b border-border">
                  <tr>
                    {['Time', 'Category', 'Action', 'Actor', 'Resource', 'Status', 'Changes'].map((h) => (
                      <th key={h} className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((entry) => (
                    <tr key={entry.id} className="hover:bg-paper-dark/50 transition-colors align-top">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-xs text-ink-soft">{formatTime(entry.created_at)}</p>
                        <p className="text-[11px] text-ink-soft/50"><RelativeTime iso={entry.created_at} /></p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-bold uppercase tracking-wide ${actionColor(entry.action)}`}>
                          {actionCategory(entry.action)}
                        </span>
                      </td>
                      <td className="px-4 py-3 min-w-40">
                        <span className="text-sm font-semibold text-ink">{actionLabel(entry.action)}</span>
                        <p className="text-[11px] font-mono text-ink-soft/60 mt-0.5">{entry.action}</p>
                      </td>
                      <td className="px-4 py-3 min-w-36">
                        {entry.actor_name ? (
                          <>
                            <p className="text-sm text-ink font-semibold">{entry.actor_name}</p>
                            <p className="text-[11px] text-ink-soft">{entry.actor_email}</p>
                            {entry.actor_role && (
                              <p className="text-[11px] text-ink-soft/60 capitalize">{entry.actor_role.replace('_', ' ')}</p>
                            )}
                          </>
                        ) : (
                          <span className="text-xs text-ink-soft/40 italic">System</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {entry.resource_type && (
                          <p className="text-xs text-ink capitalize">{entry.resource_type.replace('_', ' ')}</p>
                        )}
                        {entry.resource_id && (
                          <p className="text-[11px] font-mono text-ink-soft/60 truncate max-w-[120px]">{entry.resource_id}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {entry.status === 'success' ? (
                          <span className="inline-flex items-center gap-1 text-forest text-xs font-semibold">
                            <CheckCircle2 size={12} /> Success
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-crimson text-xs font-semibold">
                            <XCircle size={12} /> {entry.status}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 min-w-32">
                        {entry.new_value && Object.keys(entry.new_value).length > 0 && (
                          <ExpandableJson data={entry.new_value} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile card list */}
            <div className="md:hidden divide-y divide-border">
              {filtered.map((entry) => (
                <div key={entry.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold uppercase ${actionColor(entry.action)}`}>{actionCategory(entry.action)}</span>
                      <span className="text-sm font-semibold text-ink">{actionLabel(entry.action)}</span>
                    </div>
                    {entry.status === 'success' ? (
                      <CheckCircle2 size={14} className="text-forest shrink-0 mt-0.5" />
                    ) : (
                      <XCircle size={14} className="text-crimson shrink-0 mt-0.5" />
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-ink-soft flex-wrap">
                    {entry.actor_name && <span>{entry.actor_name}</span>}
                    {entry.resource_type && <span className="capitalize">{entry.resource_type.replace('_', ' ')}</span>}
                    <span className="flex items-center gap-1"><Clock size={11} /><RelativeTime iso={entry.created_at} /></span>
                  </div>
                  {entry.new_value && Object.keys(entry.new_value).length > 0 && (
                    <ExpandableJson data={entry.new_value} />
                  )}
                </div>
              ))}
            </div>

            <div className="px-4 py-3 border-t border-border bg-paper-dark flex items-center justify-between">
              <p className="text-xs text-ink-soft font-jakarta">Showing {filtered.length} entries</p>
              {hasMore && (
                <button
                  onClick={() => fetchEntries(offset + LIMIT, false)}
                  disabled={loadMore}
                  className="flex items-center gap-1.5 text-xs font-semibold text-saffron hover:text-saffron-dark disabled:opacity-60 transition-colors"
                >
                  {loadMore ? <Loader2 size={12} className="animate-spin" /> : null}
                  Load more
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
