'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, Building2, CheckCircle2, Clock, Copy, DollarSign,
  Loader2, Mail, MapPin, Package, Power, RefreshCw, RotateCcw, Save,
  Table2, Trash2, WalletCards, XCircle,
} from 'lucide-react';
import {
  deleteCafe, getCafeDetail, getCafeStats, resendWelcomeEmail, setCafeLimits,
  toggleCafeActive, type CafeDetail, type CafeStats,
} from '@/lib/services/cafeService';
import ManagePlanModal from '@/components/shared/ManagePlanModal';
import { PLAN_CHIP_COLORS, apiErrorMessage, planLabel, money } from '@/lib/display';
import { PriceTag } from '@/components/shared';

export default function CafeDetailPage() {
  const router = useRouter();
  const params = useParams();
  const cafeId = params.id as string;

  const [cafe, setCafe] = useState<CafeDetail | null>(null);
  const [stats, setStats] = useState<CafeStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [managePlanOpen, setManagePlanOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [maxBranchesDraft, setMaxBranchesDraft] = useState('');
  const [tableLimitDrafts, setTableLimitDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, s] = await Promise.all([
        getCafeDetail(cafeId),
        getCafeStats(cafeId)
      ]);
      setCafe(c);
      setStats(s);
      setMaxBranchesDraft(c.max_branches?.toString() ?? '');
      setTableLimitDrafts(Object.fromEntries(c.branches.map((branch) => [
        branch.id,
        branch.max_tables?.toString() ?? '',
      ])));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load cafe details.'));
    } finally {
      setLoading(false);
    }
  }, [cafeId]);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async () => {
    if (!cafe) return;
    setActionLoading('toggle');
    try {
      const { is_active } = await toggleCafeActive(cafe.id);
      setCafe((prev) => prev ? { ...prev, is_active } : null);
    } catch (err) {
      setError(apiErrorMessage(err, 'Toggle failed.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleResend = async () => {
    if (!cafe) return;
    setActionLoading('resend');
    try {
      await resendWelcomeEmail(cafe.id);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not resend email.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!cafe || !confirm(`Are you sure you want to permanently delete ${cafe.name}? This cannot be undone.`)) return;
    setActionLoading('delete');
    try {
      await deleteCafe(cafe.id);
      router.push('/super-admin/cafes');
    } catch (err) {
      setError(apiErrorMessage(err, 'Delete failed.'));
      setActionLoading(null);
    }
  };

  const copyUrl = async () => {
    if (!cafe) return;
    const url = `${window.location.origin}/cafe/${cafe.admin_login_token}`;
    await navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const saveBranchLimit = async (branchId: string) => {
    const value = tableLimitDrafts[branchId] ?? '';
    setActionLoading(`tables-${branchId}`);
    setError(null);
    try {
      const updated = await setCafeLimits(branchId, {
        max_tables: value.trim() ? Number(value) : null,
      });
      setCafe((current) => current ? {
        ...current,
        max_tables: current.id === branchId ? updated.max_tables : current.max_tables,
        branches: current.branches.map((branch) => branch.id === branchId
          ? { ...branch, max_tables: updated.max_tables }
          : branch),
      } : null);
      setTableLimitDrafts((current) => ({
        ...current,
        [branchId]: updated.max_tables?.toString() ?? '',
      }));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not update the table limit.'));
    } finally {
      setActionLoading(null);
    }
  };

  const saveBranchCountLimit = async () => {
    if (!cafe) return;
    setActionLoading('branches-limit');
    setError(null);
    try {
      const updated = await setCafeLimits(cafe.id, {
        max_branches: maxBranchesDraft.trim() ? Number(maxBranchesDraft) : null,
      });
      setCafe((current) => current ? { ...current, max_branches: updated.max_branches } : null);
      setMaxBranchesDraft(updated.max_branches?.toString() ?? '');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not update the branch limit.'));
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <div className="flex items-center gap-3 text-ink-soft">
          <Loader2 size={22} className="animate-spin text-saffron" />
          <span className="text-sm font-medium font-jakarta">Loading cafe...</span>
        </div>
      </div>
    );
  }

  if (!cafe) {
    return (
      <div className="p-8">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-sm text-ink-soft hover:text-ink mb-6">
          <ArrowLeft size={16} /> Back
        </button>
        <div className="rounded-xl border border-crimson/20 bg-crimson-light px-4 py-3 text-sm text-crimson">{error || 'Cafe not found.'}</div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto pb-20">
      <button onClick={() => router.back()} className="flex items-center gap-2 text-sm text-ink-soft hover:text-ink mb-6">
        <ArrowLeft size={16} /> Back
      </button>

      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-paper-dark border border-border flex items-center justify-center shrink-0">
            <Building2 size={28} className="text-ink-soft" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-ink font-fraunces leading-tight">{cafe.name}</h1>
            <div className="flex items-center gap-3 mt-1.5 text-sm">
              <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-widest ${PLAN_CHIP_COLORS[cafe.plan_tier] ?? 'bg-paper-dark text-ink-soft border-border'}`}>
                {planLabel(cafe.plan_tier)}
              </span>
              <span className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest ${cafe.is_active ? 'text-forest' : 'text-crimson'}`}>
                {cafe.is_active ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                {cafe.is_active ? 'Active' : 'Inactive'}
              </span>
              <span className="text-ink-soft/60 font-mono text-[11px]">ID: {cafe.id.split('-')[0]}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={copyUrl} className="min-h-10 rounded-xl border border-border px-4 text-sm font-semibold text-ink-soft flex items-center gap-2 hover:bg-paper-dark transition-colors">
            <Copy size={16} /> {copiedUrl ? 'Copied' : 'Login URL'}
          </button>
          <button onClick={() => setManagePlanOpen(true)} className="min-h-10 rounded-xl border border-saffron/30 bg-saffron/5 px-4 text-sm font-semibold text-saffron flex items-center gap-2 hover:bg-saffron/10 transition-colors">
            <WalletCards size={16} /> Renew Access
          </button>
          <button onClick={load} disabled={loading} className="w-10 h-10 rounded-xl border border-border flex items-center justify-center text-ink-soft hover:bg-paper-dark transition-colors disabled:opacity-60">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-crimson/20 bg-crimson-light px-4 py-3 text-sm text-crimson">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-paper rounded-2xl border border-border p-5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">Cafe Details</p>
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-ink-soft text-xs mb-1">Owner</p>
              <p className="font-semibold text-ink">{cafe.owner_name || '—'}</p>
            </div>
            <div>
              <p className="text-ink-soft text-xs mb-1">Email</p>
              <a href={`mailto:${cafe.owner_email}`} className="font-semibold text-ink flex items-center gap-1.5 hover:text-saffron">
                <Mail size={14} /> {cafe.owner_email || '—'}
              </a>
            </div>
            <div>
              <p className="text-ink-soft text-xs mb-1">Registered</p>
              <p className="font-semibold text-ink flex items-center gap-1.5">
                <Clock size={14} className="text-ink-soft" /> {new Date(cafe.created_at).toLocaleDateString()}
              </p>
            </div>
            <div>
              <p className="text-ink-soft text-xs mb-1">Users</p>
              <p className="font-semibold text-ink">{cafe.user_count} total staff/admin users</p>
            </div>
          </div>
        </div>

        <div className="bg-paper rounded-2xl border border-border p-5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">Subscription</p>
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-ink-soft text-xs mb-1">Current Plan</p>
              <p className="font-semibold text-ink capitalize">{planLabel(cafe.plan_tier)}</p>
            </div>
            <div>
              <p className="text-ink-soft text-xs mb-1">Status</p>
              <p className={`font-semibold ${(cafe.days_remaining ?? 0) <= 0 ? 'text-crimson' : 'text-forest'}`}>
                {(cafe.days_remaining ?? 0) <= 0 ? 'Expired' : `${cafe.days_remaining} days remaining`}
              </p>
            </div>
            <div>
              <p className="text-ink-soft text-xs mb-1">Expires On</p>
              <p className="font-semibold text-ink">
                {cafe.plan_expires_at ? new Date(cafe.plan_expires_at).toLocaleDateString() : 'Lifetime / No Expiry'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-paper rounded-2xl border border-border p-5 shadow-sm flex flex-col">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">Danger Zone</p>
          <div className="space-y-3 flex-1">
            <button
              onClick={handleToggle}
              disabled={!!actionLoading}
              className={`w-full h-10 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${cafe.is_active ? 'border-crimson/30 text-crimson hover:bg-crimson-light' : 'border-forest/30 text-forest hover:bg-forest-light'}`}
            >
              {actionLoading === 'toggle' ? <Loader2 size={16} className="animate-spin" /> : <Power size={16} />}
              {cafe.is_active ? 'Suspend Cafe' : 'Re-activate Cafe'}
            </button>
            <button
              onClick={handleResend}
              disabled={!!actionLoading}
              className="w-full h-10 rounded-xl border border-border text-sm font-semibold text-ink-soft flex items-center justify-center gap-2 hover:bg-paper-dark transition-colors disabled:opacity-60"
            >
              {actionLoading === 'resend' ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />}
              Resend Welcome Email
            </button>
          </div>
          <button
            onClick={handleDelete}
            disabled={!!actionLoading}
            className="w-full h-10 rounded-xl bg-crimson-light/50 border border-crimson/20 text-sm font-semibold text-crimson flex items-center justify-center gap-2 mt-4 hover:bg-crimson hover:text-white transition-colors disabled:opacity-60"
          >
            {actionLoading === 'delete' ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
            Delete Permanently
          </button>
        </div>
      </div>

      <section className="mb-6 border-y border-border bg-paper py-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink font-fraunces">Branches and limits</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {cafe.branch_count} branch{cafe.branch_count !== 1 ? 'es' : ''}. Leave a limit blank for unlimited access.
            </p>
          </div>
          <div className="flex w-full items-end gap-2 md:w-auto">
            <label className="flex-1 md:w-48">
              <span className="mb-1.5 block text-xs font-semibold text-ink-soft">Maximum branches</span>
              <input
                type="number"
                min={1}
                value={maxBranchesDraft}
                onChange={(event) => setMaxBranchesDraft(event.target.value)}
                placeholder="Unlimited"
                className="h-10 w-full rounded-lg border border-border bg-paper px-3 text-sm outline-none focus:border-saffron"
              />
            </label>
            <button
              type="button"
              onClick={saveBranchCountLimit}
              disabled={!!actionLoading}
              className="flex h-10 items-center gap-2 rounded-lg bg-saffron px-4 text-sm font-semibold text-white transition-colors hover:bg-saffron/90 disabled:opacity-60"
            >
              {actionLoading === 'branches-limit' ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Save
            </button>
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-lg border border-border">
          <div className="hidden grid-cols-[minmax(0,1fr)_120px_230px] gap-4 border-b border-border bg-paper-dark px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 md:grid">
            <span>Branch</span>
            <span>Tables</span>
            <span>Maximum tables</span>
          </div>
          <div className="divide-y divide-border">
            {cafe.branches.map((branch) => (
              <div key={branch.id} className="grid gap-4 px-4 py-4 md:grid-cols-[minmax(0,1fr)_120px_230px] md:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Building2 size={16} className="shrink-0 text-saffron" />
                    <p className="truncate text-sm font-semibold text-ink">{branch.name}</p>
                    <span className={`text-[10px] font-bold uppercase ${branch.is_active ? 'text-forest' : 'text-crimson'}`}>
                      {branch.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-ink-soft">
                    <MapPin size={12} className="shrink-0" />
                    {branch.address || 'No address provided'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 md:hidden">Tables</span>
                  <p className="mt-0.5 text-sm font-semibold text-ink md:mt-0">
                    {branch.table_count}{branch.max_tables !== null ? ` / ${branch.max_tables}` : ''}
                  </p>
                </div>
                <div className="flex items-end gap-2">
                  <label className="flex-1">
                    <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 md:hidden">
                      Maximum tables
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={tableLimitDrafts[branch.id] ?? ''}
                      onChange={(event) => setTableLimitDrafts((current) => ({
                        ...current,
                        [branch.id]: event.target.value,
                      }))}
                      placeholder="Unlimited"
                      aria-label={`Maximum tables for ${branch.name}`}
                      className="h-9 w-full rounded-lg border border-border bg-paper px-3 text-sm outline-none focus:border-saffron"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => saveBranchLimit(branch.id)}
                    disabled={!!actionLoading}
                    aria-label={`Save table limit for ${branch.name}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-ink-soft transition-colors hover:border-saffron/40 hover:text-saffron disabled:opacity-60"
                  >
                    {actionLoading === `tables-${branch.id}`
                      ? <Loader2 size={15} className="animate-spin" />
                      : <Save size={15} />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {stats && (
        <div className="bg-paper rounded-2xl border border-border shadow-sm p-6">
          <h2 className="text-lg font-bold text-ink font-fraunces mb-6">Lifetime Statistics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <div className="flex items-center gap-2 text-ink-soft mb-1">
                <DollarSign size={16} className="text-saffron" />
                <span className="text-xs font-semibold uppercase tracking-widest">Revenue</span>
              </div>
              <PriceTag amount={money(stats.total_revenue)} className="text-2xl font-bold text-ink" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-ink-soft mb-1">
                <Package size={16} className="text-forest" />
                <span className="text-xs font-semibold uppercase tracking-widest">Orders</span>
              </div>
              <p className="text-2xl font-bold text-ink">{stats.total_orders.toLocaleString()}</p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-ink-soft mb-1">
                <Table2 size={16} className="text-turmeric" />
                <span className="text-xs font-semibold uppercase tracking-widest">Tables</span>
              </div>
              <p className="text-2xl font-bold text-ink">{stats.tables_count}</p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-ink-soft mb-1">
                <Package size={16} className="text-ink-soft" />
                <span className="text-xs font-semibold uppercase tracking-widest">Menu Items</span>
              </div>
              <p className="text-2xl font-bold text-ink">{stats.menu_items_count}</p>
            </div>
          </div>
        </div>
      )}

      {managePlanOpen && (
        <ManagePlanModal
          cafe={cafe}
          onClose={() => setManagePlanOpen(false)}
          onSaved={(updated) => {
            setCafe((current) => current ? { ...current, ...updated, branches: current.branches } : null);
            setManagePlanOpen(false);
          }}
        />
      )}
    </div>
  );
}
