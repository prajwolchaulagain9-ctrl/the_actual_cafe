'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, Building2, Clock, Copy, Loader2, Mail, Package,
  Power, RotateCcw, ShoppingBag, Star, Trash2, Users, WalletCards,
  UtensilsCrossed, LayoutGrid, CheckCircle2, XCircle,
} from 'lucide-react';
import {
  getCafeDetail, getCafeStats, deleteCafe, rechargeCafe,
  resendWelcomeEmail, toggleCafeActive,
  type CafeListItem, type CafeStats,
} from '@/lib/services/cafeService';
import { getPlatformUsers, type PlatformUser } from '@/lib/services/reportService';
import { PriceTag } from '@/components/shared';

type ErrorShape = { response?: { data?: { error?: { message?: string }; detail?: { message?: string } } } };

const PLAN_COLORS: Record<string, string> = {
  trial: 'bg-turmeric-light text-turmeric border-turmeric/30',
  starter: 'bg-blue-50 text-blue-700 border-blue-200',
  growth: 'bg-forest/10 text-forest border-forest/30',
  business: 'bg-saffron/10 text-saffron border-saffron/30',
};

const ROLE_LABELS: Record<string, string> = {
  cafe_owner: 'Owner',
  admin: 'Admin',
  staff: 'Staff',
  waiter: 'Waiter',
  kitchen_staff: 'Kitchen',
  customer: 'Customer',
};

const ROLE_COLORS: Record<string, string> = {
  cafe_owner: 'bg-forest/10 text-forest border-forest/20',
  admin: 'bg-blue-50 text-blue-700 border-blue-200',
  staff: 'bg-purple-50 text-purple-700 border-purple-200',
  waiter: 'bg-pink-50 text-pink-700 border-pink-200',
  kitchen_staff: 'bg-orange-50 text-orange-700 border-orange-200',
  customer: 'bg-paper-dark text-ink-soft border-border',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatRelative(iso: string | null) {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function CafeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const cafeId = params?.id as string;

  const [cafe, setCafe] = useState<CafeListItem | null>(null);
  const [stats, setStats] = useState<CafeStats | null>(null);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Recharge modal
  const [showRecharge, setShowRecharge] = useState(false);
  const [rechargeDays, setRechargeDays] = useState('30');
  const [rechargeTier, setRechargeTier] = useState('growth');

  // Delete modal
  const [showDelete, setShowDelete] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cafeData, statsData, allUsers] = await Promise.all([
        getCafeDetail(cafeId),
        getCafeStats(cafeId),
        getPlatformUsers(),
      ]);
      setCafe(cafeData);
      setStats(statsData);
      setUsers(allUsers.filter((u) => u.cafe_name === cafeData.name));
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Failed to load cafe.');
    } finally {
      setLoading(false);
    }
  }, [cafeId]);

  useEffect(() => { if (cafeId) load(); }, [cafeId, load]);

  const handleToggle = async () => {
    if (!cafe) return;
    setActionLoading('toggle');
    try {
      const { is_active } = await toggleCafeActive(cafe.id);
      setCafe((prev) => prev ? { ...prev, is_active } : prev);
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || 'Toggle failed.');
    } finally { setActionLoading(null); }
  };

  const handleResend = async () => {
    if (!cafe) return;
    setActionLoading('resend');
    try {
      await resendWelcomeEmail(cafe.id);
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || 'Could not resend email.');
    } finally { setActionLoading(null); }
  };

  const handleRecharge = async () => {
    if (!cafe) return;
    const days = Number(rechargeDays);
    if (!Number.isFinite(days) || days <= 0) { setError('Enter valid recharge days.'); return; }
    setActionLoading('recharge');
    setError(null);
    try {
      const updated = await rechargeCafe(cafe.id, { days, tier: rechargeTier });
      setCafe(updated);
      setShowRecharge(false);
      setRechargeDays('30');
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || 'Recharge failed.');
    } finally { setActionLoading(null); }
  };

  const handleDelete = async () => {
    if (!cafe) return;
    setActionLoading('delete');
    try {
      await deleteCafe(cafe.id);
      router.push('/super-admin/cafes');
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || 'Delete failed.');
    } finally { setActionLoading(null); }
  };

  const copyLoginUrl = async () => {
    if (!cafe) return;
    await navigator.clipboard.writeText(`${window.location.origin}/cafe/${cafe.admin_login_token}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <div className="flex items-center gap-3 text-ink-soft">
          <Loader2 size={22} className="animate-spin text-saffron" />
          <span className="text-sm font-medium font-jakarta">Loading cafe…</span>
        </div>
      </div>
    );
  }

  if (error && !cafe) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-paper">
        <p className="text-crimson font-semibold">{error}</p>
        <button onClick={() => router.push('/super-admin/cafes')} className="flex items-center gap-2 text-sm text-ink-soft hover:text-ink">
          <ArrowLeft size={16} /> Back to Cafes
        </button>
      </div>
    );
  }

  if (!cafe) return null;

  const daysLeft = cafe.days_remaining ?? 0;
  const urgencyClass =
    daysLeft <= 0 ? 'border-l-crimson' :
    daysLeft <= 3 ? 'border-l-crimson' :
    daysLeft <= 7 ? 'border-l-orange-400' :
    daysLeft <= 14 ? 'border-l-turmeric' : 'border-l-forest';

  const kpiItems = [
    { label: 'Total Orders', value: (stats?.total_orders ?? 0).toLocaleString(), icon: ShoppingBag, bg: 'bg-turmeric/10', color: 'text-turmeric' },
    { label: 'Total Revenue', value: <PriceTag amount={stats?.total_revenue ?? 0} className="text-xl font-bold text-ink" />, icon: Package, bg: 'bg-saffron/10', color: 'text-saffron' },
    { label: 'Staff & Users', value: (cafe.user_count ?? 0).toString(), icon: Users, bg: 'bg-forest/10', color: 'text-forest' },
    { label: 'Menu Items', value: (stats?.menu_items_count ?? 0).toString(), icon: UtensilsCrossed, bg: 'bg-purple-100', color: 'text-purple-600' },
    { label: 'Tables', value: (stats?.tables_count ?? 0).toString(), icon: LayoutGrid, bg: 'bg-blue-50', color: 'text-blue-600' },
    { label: 'Customers', value: (stats?.customers_count ?? 0).toString(), icon: Star, bg: 'bg-crimson/10', color: 'text-crimson' },
  ];

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <div className="px-5 md:px-8 pt-6 pb-5 border-b border-border bg-paper">
        <button
          onClick={() => router.push('/super-admin/cafes')}
          className="flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink mb-4 transition-colors"
        >
          <ArrowLeft size={15} /> Back to Cafes
        </button>
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-saffron/10 flex items-center justify-center shrink-0">
              <Building2 size={22} className="text-saffron" />
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="font-fraunces text-2xl font-bold text-ink leading-tight">{cafe.name}</h1>
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${cafe.is_active ? 'bg-forest/10 text-forest border-forest/20' : 'bg-crimson-light text-crimson border-crimson/20'}`}>
                  {cafe.is_active ? 'Active' : 'Inactive'}
                </span>
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${PLAN_COLORS[cafe.plan_tier] ?? 'bg-paper-dark text-ink-soft border-border'}`}>
                  {cafe.plan_tier.charAt(0).toUpperCase() + cafe.plan_tier.slice(1)}
                </span>
              </div>
              <div className="flex items-center gap-3 mt-1.5 flex-wrap text-sm text-ink-soft">
                <span className="font-mono">{cafe.slug}</span>
                {cafe.owner_email && (
                  <span className="flex items-center gap-1.5"><Mail size={13} />{cafe.owner_name} · {cafe.owner_email}</span>
                )}
                <span className="flex items-center gap-1.5"><Clock size={13} />Registered {formatDate(cafe.created_at)}</span>
              </div>
              <div className="mt-2">
                {daysLeft <= 0 ? (
                  <span className="text-xs font-bold text-crimson">⚠ Plan expired</span>
                ) : (
                  <span className={`text-xs font-semibold ${daysLeft <= 7 ? 'text-orange-500' : 'text-ink-soft'}`}>
                    {daysLeft} days remaining
                    {cafe.plan_expires_at && ` · expires ${formatDate(cafe.plan_expires_at)}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              onClick={() => { setShowRecharge(true); setRechargeTier(cafe.plan_tier || 'growth'); }}
              className="min-h-9 rounded-xl border border-forest/30 px-3 text-sm font-semibold text-forest flex items-center gap-1.5 hover:bg-forest-light transition-colors"
            >
              <WalletCards size={14} /> Recharge
            </button>
            <button
              onClick={copyLoginUrl}
              className="min-h-9 rounded-xl border border-border px-3 text-sm font-semibold text-ink-soft flex items-center gap-1.5 hover:bg-paper-dark transition-colors"
            >
              <Copy size={14} /> {copied ? 'Copied!' : 'Login URL'}
            </button>
            <button
              onClick={handleResend}
              disabled={actionLoading === 'resend'}
              className="min-h-9 rounded-xl border border-border px-3 text-sm font-semibold text-ink-soft flex items-center gap-1.5 hover:bg-paper-dark transition-colors disabled:opacity-60"
            >
              {actionLoading === 'resend' ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} Resend Email
            </button>
            <button
              onClick={handleToggle}
              disabled={actionLoading === 'toggle'}
              className={`min-h-9 rounded-xl border px-3 text-sm font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 ${cafe.is_active ? 'border-crimson/30 text-crimson hover:bg-crimson-light' : 'border-forest/30 text-forest hover:bg-forest-light'}`}
            >
              {actionLoading === 'toggle' ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />}
              {cafe.is_active ? 'Disable' : 'Enable'}
            </button>
            <button
              onClick={() => setShowDelete(true)}
              className="min-h-9 rounded-xl border border-crimson/30 px-3 text-sm font-semibold text-crimson flex items-center gap-1.5 hover:bg-crimson-light transition-colors"
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      </div>

      <div className="px-5 md:px-8 py-7 max-w-7xl space-y-8">
        {error && (
          <div className="rounded-xl border border-crimson/20 bg-crimson-light px-4 py-3 text-sm text-crimson">{error}</div>
        )}

        {/* KPI Strip */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">Cafe Metrics</p>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {kpiItems.map((item) => (
              <div key={item.label} className={`bg-paper rounded-2xl border border-border border-l-4 ${urgencyClass} shadow-card p-4 hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200`}>
                <div className={`w-8 h-8 rounded-xl ${item.bg} flex items-center justify-center mb-3`}>
                  <item.icon size={15} className={item.color} />
                </div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-1">{item.label}</p>
                <div className="text-xl font-bold text-ink font-jakarta">{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Staff & Users */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">Staff & Users ({users.length})</p>
          <div className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
            {users.length === 0 ? (
              <div className="p-12 text-center text-ink-soft">
                <Users size={30} className="mx-auto mb-3 opacity-30" />
                <p className="font-semibold text-ink">No users found for this cafe</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-paper-dark border-b border-border">
                    <tr>
                      {['User', 'Role', 'Status', 'Last Login', 'Joined'].map((h) => (
                        <th key={h} className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {users.map((user) => (
                      <tr key={user.id} className="hover:bg-paper-dark/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-saffron/15 flex items-center justify-center shrink-0">
                              <span className="text-saffron text-sm font-bold">{user.name.charAt(0).toUpperCase()}</span>
                            </div>
                            <div>
                              <p className="font-semibold text-ink">{user.name}</p>
                              <p className="text-xs text-ink-soft">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${ROLE_COLORS[user.role] ?? 'bg-paper-dark text-ink-soft border-border'}`}>
                            {ROLE_LABELS[user.role] ?? user.role}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {user.is_active ? (
                            <span className="inline-flex items-center gap-1.5 text-forest text-xs font-semibold">
                              <CheckCircle2 size={13} /> Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-crimson text-xs font-semibold">
                              <XCircle size={13} /> Inactive
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-soft">{formatRelative(user.last_login_at)}</td>
                        <td className="px-4 py-3 text-xs text-ink-soft">{formatDate(user.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Plan info card */}
        <div className="bg-paper border border-border rounded-2xl shadow-card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">Subscription Details</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Plan Tier', value: cafe.plan_tier.charAt(0).toUpperCase() + cafe.plan_tier.slice(1) },
              { label: 'Status', value: cafe.is_active ? 'Active' : 'Inactive' },
              { label: 'Days Remaining', value: daysLeft <= 0 ? 'Expired' : `${daysLeft} days` },
              { label: 'Expires On', value: cafe.plan_expires_at ? formatDate(cafe.plan_expires_at) : 'N/A' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-paper-dark p-4">
                <p className="text-[11px] font-semibold text-ink-soft font-jakarta mb-1">{item.label}</p>
                <p className="text-base font-bold text-ink font-jakarta">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recharge Modal */}
      {showRecharge && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-xl border border-border p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-ink">Recharge {cafe.name}</h2>
            <p className="mt-1.5 text-sm text-ink-soft">Add subscription days and set the plan tier.</p>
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
              <button onClick={() => setShowRecharge(false)} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button onClick={handleRecharge} disabled={actionLoading === 'recharge'}
                className="min-h-10 rounded-lg bg-forest px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60 hover:bg-forest-dark transition-colors">
                {actionLoading === 'recharge' ? <Loader2 size={16} className="animate-spin" /> : <WalletCards size={16} />} Recharge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDelete && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-xl border border-border p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-ink">Delete {cafe.name}?</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              This permanently deletes <strong>{cafe.name}</strong> and all its data — menu, orders, tables, staff, customers. This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowDelete(false)} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button onClick={handleDelete} disabled={actionLoading === 'delete'}
                className="min-h-10 rounded-lg bg-crimson px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60">
                {actionLoading === 'delete' ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
