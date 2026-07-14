'use client';

import { useEffect, useMemo, useState } from 'react';
import { Crown, Download, Loader2, Search, TrendingUp, Users, Wallet, AlertTriangle, UserCheck, X } from 'lucide-react';
import { listCustomers, type Customer } from '@/lib/services/customerService';
import LoadError from '@/components/shared/LoadError';

function money(v: number | string) { return Number(v || 0); }
function short(v: number | string) {
  const n = money(v);
  return n >= 1000 ? `Rs. ${(n / 1000).toFixed(1)}k` : `Rs. ${n.toFixed(0)}`;
}

function getSegment(c: Customer) {
  const spent = money(c.total_spent);
  const ageDays = (Date.now() - new Date(c.created_at).getTime()) / 86400000;
  if (spent > 5000 || c.total_visits > 20) return 'top-spenders' as const;
  if (ageDays > 30 && c.total_visits <= 2) return 'at-risk' as const;
  return 'regular' as const;
}

type Seg = 'all' | 'top-spenders' | 'regular' | 'at-risk';

export default function AdminCustomerAnalyticsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'spent' | 'visits' | 'newest'>('spent');
  const [seg, setSeg] = useState<Seg>('all');

  const load = () => {
    listCustomers().then((d) => { setCustomers(d); setLoadError(null); }).catch(() => setLoadError('Could not load customers.')).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const topSpenders = useMemo(() => customers.filter((c) => getSegment(c) === 'top-spenders').sort((a, b) => money(b.total_spent) - money(a.total_spent)), [customers]);
  const regulars = useMemo(() => customers.filter((c) => getSegment(c) === 'regular'), [customers]);
  const atRisk = useMemo(() => customers.filter((c) => getSegment(c) === 'at-risk'), [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = seg === 'top-spenders' ? topSpenders : seg === 'regular' ? regulars : seg === 'at-risk' ? atRisk : customers;
    if (q) list = list.filter((c) => (c.name ?? '').toLowerCase().includes(q) || c.phone.includes(q));
    return [...list].sort((a, b) => sortBy === 'spent' ? money(b.total_spent) - money(a.total_spent) : sortBy === 'visits' ? b.total_visits - a.total_visits : new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [customers, search, sortBy, seg, topSpenders, regulars, atRisk]);

  const totalSpent = customers.reduce((s, c) => s + money(c.total_spent), 0);

  if (loadError) return <div className="p-6"><LoadError message={loadError} onRetry={load} /></div>;

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto pb-20 font-jakarta">
      <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Customers</h1>
          <p className="text-sm text-ink-soft mt-1">Spending, visits, and segments at a glance.</p>
        </div>
        {!loading && customers.length > 0 && (
          <button onClick={() => {
            const rows = filtered.map((c) => [c.name ?? '', c.phone, c.total_visits, money(c.total_spent).toFixed(0), getSegment(c)].join(','));
            const blob = new Blob([['Name,Phone,Visits,Spent,Segment', ...rows].join('\n')], { type: 'text/csv' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'customers.csv'; a.click();
          }} className="h-9 px-3 rounded-xl border border-border text-xs font-bold text-ink-soft hover:bg-paper-dark flex items-center gap-1.5">
            <Download size={13} /> Export
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24"><Loader2 size={24} className="animate-spin text-saffron" /></div>
      ) : customers.length === 0 ? (
        <div className="flex flex-col items-center py-24 text-center gap-3">
          <Users size={36} className="text-ink-soft/40" />
          <p className="font-semibold text-ink">No customers yet</p>
          <p className="text-sm text-ink-soft">Customers appear when they scan your QR code.</p>
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
            {[
              { label: 'Total Customers', value: customers.length, icon: Users, color: 'text-saffron', bg: 'bg-saffron/10' },
              { label: 'Total Visits', value: customers.reduce((s, c) => s + c.total_visits, 0).toLocaleString(), icon: TrendingUp, color: 'text-forest', bg: 'bg-forest/10' },
              { label: 'Lifetime Revenue', value: totalSpent >= 1000 ? `Rs. ${(totalSpent / 1000).toFixed(1)}k` : `Rs. ${totalSpent.toFixed(0)}`, icon: Wallet, color: 'text-turmeric', bg: 'bg-turmeric/10' },
            ].map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className="bg-paper border border-border rounded-2xl p-4 shadow-card flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center shrink-0`}><Icon size={18} className={color} /></div>
                <div><p className="text-xs text-ink-soft font-medium">{label}</p><p className="text-xl font-bold text-ink mt-0.5">{value}</p></div>
              </div>
            ))}
          </div>

          {/* Segment cards */}
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-3">Customer Groups</p>
          <div className="grid grid-cols-3 gap-3 mb-5">
            {[
              { key: 'top-spenders' as Seg, label: 'Top Spenders', count: topSpenders.length, sub: topSpenders[0] ? `#1 — ${topSpenders[0].name || topSpenders[0].phone.slice(-4)}` : 'None yet', icon: <Crown size={15} className="text-saffron" />, cls: 'bg-saffron/10 border-saffron/20' },
              { key: 'regular' as Seg, label: 'Regulars', count: regulars.length, sub: 'Visit frequently', icon: <UserCheck size={15} className="text-forest" />, cls: 'bg-forest/10 border-forest/20' },
              { key: 'at-risk' as Seg, label: 'At Risk', count: atRisk.length, sub: "Haven't returned", icon: <AlertTriangle size={15} className="text-crimson" />, cls: 'bg-crimson/10 border-crimson/20' },
            ].map(({ key, label, count, sub, icon, cls }) => (
              <button key={key} onClick={() => setSeg(seg === key ? 'all' : key)}
                className={`rounded-2xl border p-3 text-left transition-all ${seg === key ? `${cls} shadow-md` : 'bg-paper border-border hover:shadow-sm'}`}>
                <div className="flex items-center justify-between mb-1">{icon}<span className="font-fraunces text-xl font-bold text-ink">{count}</span></div>
                <p className="font-bold text-sm text-ink">{label}</p>
                <p className="text-xs text-ink-soft truncate">{sub}</p>
              </button>
            ))}
          </div>

          {/* Search + sort */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <div className="relative flex-1 min-w-[140px]">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or phone…"
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-border bg-paper text-sm text-ink outline-none focus:border-saffron" />
            </div>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-9 px-3 rounded-xl border border-border bg-paper text-sm text-ink-soft outline-none">
              <option value="spent">Top Spenders</option>
              <option value="visits">Most Visits</option>
              <option value="newest">Newest</option>
            </select>
            {(search || seg !== 'all') && (
              <button onClick={() => { setSearch(''); setSeg('all'); }} className="h-9 px-3 rounded-xl border border-border text-xs font-bold text-ink-soft hover:bg-paper-dark flex items-center gap-1"><X size={12} /> Clear</button>
            )}
          </div>

          {/* Table */}
          <div className="bg-paper border border-border rounded-2xl overflow-hidden shadow-card">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <p className="text-xs font-bold text-ink-soft uppercase tracking-widest">{filtered.length} customer{filtered.length !== 1 ? 's' : ''}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-paper-dark border-b border-border">
                  <tr>
                    {['Customer', 'Visits', 'Spent', 'Khata', 'Joined'].map((h) => (
                      <th key={h} className="px-4 py-3 text-xs font-semibold text-ink-soft uppercase tracking-wider whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((c) => {
                    const balance = money(c.khata_balance);
                    const s = getSegment(c);
                    return (
                      <tr key={c.id} className="hover:bg-paper-dark/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-saffron/10 flex items-center justify-center shrink-0">
                              <span className="font-bold text-saffron text-xs">{(c.name || c.phone).charAt(0).toUpperCase()}</span>
                            </div>
                            <div>
                              <p className="font-semibold text-ink">{c.name || 'Guest'}</p>
                              <p className="text-xs text-ink-soft">{c.phone}</p>
                            </div>
                            {s === 'top-spenders' && <Crown size={12} className="text-saffron shrink-0" />}
                            {s === 'at-risk' && <AlertTriangle size={12} className="text-crimson shrink-0" />}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-ink">{c.total_visits}</td>
                        <td className="px-4 py-3 font-semibold text-forest">{short(c.total_spent)}</td>
                        <td className="px-4 py-3">
                          {balance !== 0 ? (
                            <span className={`text-xs font-bold ${balance > 0 ? 'text-crimson' : 'text-forest'}`}>{balance > 0 ? 'Owes ' : 'Credit '}{short(Math.abs(balance))}</span>
                          ) : <span className="text-ink-soft text-xs">—</span>}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-soft">{new Date(c.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: '2-digit' })}</td>
                      </tr>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-ink-soft">No customers match your filter.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
