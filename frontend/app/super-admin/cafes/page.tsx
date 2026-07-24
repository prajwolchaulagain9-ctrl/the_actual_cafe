'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check, Clock, Copy, Eye, EyeOff, ExternalLink, Loader2, Mail, MapPin, MessageCircle,
  MessageSquare, Phone, Power, RefreshCw, RotateCcw, Search, Trash2, WalletCards, X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { approveCafeRequest, listCafeRequests, rejectCafeRequest, type CafeRequest, type CafeRequestStatus } from '@/lib/services/cafeRequestService';
import { deleteCafe, listCafes, resendWelcomeEmail, setCafeLimits, toggleCafeActive, type CafeListItem } from '@/lib/services/cafeService';
import ManagePlanModal from '@/components/shared/ManagePlanModal';
import { PLAN_CHIP_COLORS, PLAN_DOT_COLORS, apiErrorMessage, planLabel } from '@/lib/display';


function statusClass(status: CafeRequestStatus) {
  if (status === 'approved') return 'bg-forest/10 text-forest border-forest/20';
  if (status === 'rejected') return 'bg-crimson-light text-crimson border-crimson/20';
  return 'bg-turmeric-light text-turmeric border-turmeric/20';
}

function planClass(plan: string) {
  return PLAN_CHIP_COLORS[plan] ?? 'bg-paper-dark text-ink-soft border-border';
}

function planDotClass(plan: string) {
  return PLAN_DOT_COLORS[plan] ?? 'bg-ink-soft/40';
}

function generatePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  return Array.from({ length: 14 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

/** Renders a location string as a clickable Google Maps link.
 *  If the string looks like "lat,lng" coordinates, links directly.
 *  Otherwise, does a Maps text search.
 */
function LocationLink({ location }: { location: string }) {
  const coordPattern = /^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/;
  const isCoords = coordPattern.test(location.trim());
  const mapsUrl = isCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(location.trim())}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`;

  return (
    <a
      href={mapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-start gap-2 text-saffron hover:text-saffron/80 hover:underline transition-colors group"
      title={`Open in Google Maps: ${location}`}
    >
      <MapPin size={14} className="mt-0.5 shrink-0 text-saffron" />
      <span className="text-xs leading-relaxed">{location}</span>
      <ExternalLink size={11} className="mt-0.5 shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" />
    </a>
  );
}

export default function SuperAdminCafesPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'pending' | 'history' | 'registered'>('pending');
  const [requests, setRequests] = useState<CafeRequest[]>([]);
  const [cafes, setCafes] = useState<CafeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cafeSearch, setCafeSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired' | 'inactive'>('all');
  const [planFilter, setPlanFilter] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'expiry' | 'plan'>('newest');
  const [limitDrafts, setLimitDrafts] = useState<Record<string, { max_tables: string; max_branches: string; allow_translation: boolean }>>({});

  // Approve modal
  const [approveTarget, setApproveTarget] = useState<CafeRequest | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [approveMessage, setApproveMessage] = useState('');
  const [approvedResult, setApprovedResult] = useState<{ cafeName: string; loginUrl: string } | null>(null);
  const [copiedLoginUrl, setCopiedLoginUrl] = useState(false);

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState<CafeRequest | null>(null);
  const [rejectMessage, setRejectMessage] = useState('');

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<CafeListItem | null>(null);

  // Renew Access modal
  const [managePlanTarget, setManagePlanTarget] = useState<CafeListItem | null>(null);

  const [reviewTarget, setReviewTarget] = useState<CafeRequest | null>(null);

  // Copy URL state (keyed by cafe id)
  const [copiedCafeId, setCopiedCafeId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqs, cafeList] = await Promise.all([listCafeRequests(), listCafes()]);
      setRequests(reqs);
      setCafes(cafeList);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    setLimitDrafts((current) => {
      const next = { ...current };
      for (const cafe of cafes) {
        if (!next[cafe.id]) {
          next[cafe.id] = {
            max_tables: cafe.max_tables?.toString() ?? '',
            max_branches: cafe.max_branches?.toString() ?? '',
            allow_translation: cafe.allow_translation ?? false,
          };
        }
      }
      return next;
    });
  }, [cafes]);

  const pendingCount = useMemo(() => requests.filter((r) => r.status === 'pending').length, [requests]);
  const visibleRequests = useMemo(() => {
    if (activeTab === 'pending') return requests.filter((r) => r.status === 'pending');
    return requests.filter((r) => r.status !== 'pending');
  }, [activeTab, requests]);

  const availablePlans = useMemo(() => {
    const seen = new Set<string>();
    cafes.forEach((c) => { if (c.plan_tier) seen.add(c.plan_tier); });
    return Array.from(seen).sort();
  }, [cafes]);

  const filteredCafes = useMemo(() => {
    const q = cafeSearch.trim().toLowerCase();
    let list = cafes.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q) && !(c.owner_name ?? '').toLowerCase().includes(q) && !(c.owner_email ?? '').toLowerCase().includes(q)) return false;
      if (statusFilter === 'active' && !c.is_active) return false;
      if (statusFilter === 'inactive' && c.is_active) return false;
      if (statusFilter === 'expired' && (c.days_remaining ?? 1) > 0) return false;
      if (planFilter && c.plan_tier !== planFilter) return false;
      return true;
    });
    if (sortBy === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'expiry') list = [...list].sort((a, b) => (a.days_remaining ?? 999) - (b.days_remaining ?? 999));
    else if (sortBy === 'plan') list = [...list].sort((a, b) => a.plan_tier.localeCompare(b.plan_tier));
    else list = [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return list;
  }, [cafes, cafeSearch, statusFilter, planFilter, sortBy]);

  const approve = async () => {
    if (!approveTarget) return;
    setActionLoading(approveTarget.id);
    setError(null);
    try {
      await approveCafeRequest(approveTarget.id, tempPassword, approveMessage);
      const loginUrl = `${window.location.origin}/cafe/`;
      setApprovedResult({ cafeName: approveTarget.cafe_name, loginUrl });
      setApproveTarget(null);
      setTempPassword('');
      setApproveMessage('');
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Approval failed.'));
    } finally {
      setActionLoading(null);
    }
  };

  const reject = async () => {
    if (!rejectTarget) return;
    setActionLoading(rejectTarget.id);
    setError(null);
    try {
      await rejectCafeRequest(rejectTarget.id, rejectMessage);
      setRejectTarget(null);
      setRejectMessage('');
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Reject failed.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(deleteTarget.id);
    setError(null);
    try {
      await deleteCafe(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Delete failed.'));
    } finally {
      setActionLoading(null);
    }
  };


  const handleToggle = async (cafe: CafeListItem) => {
    setActionLoading(cafe.id);
    try {
      const { is_active } = await toggleCafeActive(cafe.id);
      setCafes((prev) => prev.map((c) => c.id === cafe.id ? { ...c, is_active } : c));
    } catch (err) {
      setError(apiErrorMessage(err, 'Toggle failed.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleResend = async (cafe: CafeListItem) => {
    setActionLoading(`resend-${cafe.id}`);
    try {
      await resendWelcomeEmail(cafe.id);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not resend email.'));
    } finally {
      setActionLoading(null);
    }
  };

  const saveLimits = async (cafe: CafeListItem) => {
    const draft = limitDrafts[cafe.id] ?? { max_tables: '', max_branches: '', allow_translation: cafe.allow_translation };
    setActionLoading(`limits-${cafe.id}`);
    setError(null);
    try {
      const updated = await setCafeLimits(cafe.id, {
        max_tables: draft.max_tables.trim() ? Number(draft.max_tables) : null,
        max_branches: draft.max_branches.trim() ? Number(draft.max_branches) : null,
        allow_translation: draft.allow_translation,
      });
      setCafes((prev) => prev.map((c) => c.id === updated.id ? updated : c));
      setLimitDrafts((prev) => ({
        ...prev,
        [cafe.id]: {
          max_tables: updated.max_tables?.toString() ?? '',
          max_branches: updated.max_branches?.toString() ?? '',
          allow_translation: updated.allow_translation,
        },
      }));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not update limits.'));
    } finally {
      setActionLoading(null);
    }
  };

  const copyUrl = async (cafe: CafeListItem) => {
    const url = `${window.location.origin}/cafe/${cafe.admin_login_token}`;
    await navigator.clipboard.writeText(url);
    setCopiedCafeId(cafe.id);
    setTimeout(() => setCopiedCafeId(null), 2000);
  };

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto pb-20">
      <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink font-fraunces">Cafe Management</h1>
          <p className="mt-2 text-ink-soft">Review onboarding requests and manage registered cafes.</p>
        </div>
        <button onClick={load} disabled={loading} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink flex items-center justify-center gap-2 bg-paper disabled:opacity-60">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="mb-5 inline-flex rounded-lg border border-border bg-paper p-1 gap-0.5">
        <button onClick={() => setActiveTab('pending')} className={`px-4 py-2 rounded-md text-sm font-semibold flex items-center gap-2 ${activeTab === 'pending' ? 'bg-saffron text-white' : 'text-ink-soft hover:text-ink'}`}>
          Pending
          {pendingCount > 0 && (
            <span className={`text-[11px] font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center ${activeTab === 'pending' ? 'bg-white/25 text-white' : 'bg-crimson text-white'}`}>
              {pendingCount}
            </span>
          )}
        </button>
        <button onClick={() => setActiveTab('history')} className={`px-4 py-2 rounded-md text-sm font-semibold ${activeTab === 'history' ? 'bg-saffron text-white' : 'text-ink-soft hover:text-ink'}`}>
          Approved / Rejected
        </button>
        <button onClick={() => setActiveTab('registered')} className={`px-4 py-2 rounded-md text-sm font-semibold flex items-center gap-2 ${activeTab === 'registered' ? 'bg-saffron text-white' : 'text-ink-soft hover:text-ink'}`}>
          Registered Cafes
          <span className={`text-[11px] font-bold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center ${activeTab === 'registered' ? 'bg-white/25 text-white' : 'bg-paper-dark text-ink-soft'}`}>
            {cafes.length}
          </span>
        </button>
      </div>

      {error && <div className="mb-5 rounded-lg border border-crimson/20 bg-crimson-light px-4 py-3 text-sm text-crimson">{error}</div>}

      {loading ? (
        <div className="py-20 flex justify-center text-saffron"><Loader2 className="animate-spin" size={28} /></div>
      ) : activeTab === 'registered' ? (
        <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative max-w-xs flex-1 min-w-48">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
              <input
                value={cafeSearch}
                onChange={(e) => setCafeSearch(e.target.value)}
                placeholder="Search by name, owner, email…"
                className="h-10 w-full pl-9 pr-3 rounded-lg border border-border outline-none focus:border-saffron text-sm"
              />
            </div>
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="h-10 rounded-lg border border-border bg-paper px-3 text-sm text-ink outline-none focus:border-saffron"
            >
              <option value="">All plans</option>
              {availablePlans.map((p) => (
                <option key={p} value={p}>{planLabel(p)}</option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-10 rounded-lg border border-border bg-paper px-3 text-sm text-ink outline-none focus:border-saffron"
            >
              <option value="newest">Sort: Newest</option>
              <option value="name">Sort: Name A–Z</option>
              <option value="expiry">Sort: Expiry soonest</option>
              <option value="plan">Sort: Plan</option>
            </select>
            <span className="text-sm text-ink-soft shrink-0">{filteredCafes.length} of {cafes.length}</span>
          </div>
          <div className="flex gap-2">
            {(['all', 'active', 'expired', 'inactive'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${statusFilter === s ? 'bg-saffron text-white border-saffron' : 'bg-paper border-border text-ink-soft hover:text-ink'}`}
              >
                {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
          <div className="bg-paper border border-border rounded-lg overflow-hidden shadow-sm">
            {filteredCafes.length === 0 ? (
              <div className="p-10 text-center text-ink-soft">No cafes found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-paper border-b border-border text-ink-soft">
                    <tr>
                      <th className="px-4 py-3">Registered</th>
                      <th className="px-4 py-3">Cafe</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3">Users</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Limits</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredCafes.map((cafe) => (
                      <tr key={cafe.id} className="align-top hover:bg-paper-dark/40 transition-colors">
                        <td className="px-4 py-3 text-ink-soft whitespace-nowrap"><Clock size={14} className="inline mr-1" />{new Date(cafe.created_at).toLocaleDateString()}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => router.push(`/super-admin/cafes/${cafe.id}`)}
                            className="font-semibold text-ink hover:text-saffron flex items-center gap-1.5 group transition-colors"
                          >
                            {cafe.name}
                            <ExternalLink size={12} className="opacity-0 group-hover:opacity-60 transition-opacity" />
                          </button>
                          <p className="text-xs text-ink-soft font-mono mt-0.5">{cafe.slug}</p>
                        </td>
                        <td className="px-4 py-3 text-ink">{cafe.owner_name || '-'}<br /><span className="text-ink-soft text-xs">{cafe.owner_email || ''}</span></td>
                        <td className="px-4 py-3 text-ink-soft">{cafe.user_count}</td>
                        <td className="px-4 py-3 min-w-36">
                          <p className="font-semibold text-ink capitalize">{cafe.plan_tier || 'trial'}</p>
                          <p className={`text-xs mt-0.5 ${(cafe.days_remaining ?? 0) <= 0 ? 'text-crimson font-semibold' : 'text-ink-soft'}`}>
                            {(cafe.days_remaining ?? 0) <= 0 ? 'Expired' : `${cafe.days_remaining} days left`}
                          </p>
                          {cafe.plan_expires_at && <p className="text-[11px] text-ink-soft">Until {new Date(cafe.plan_expires_at).toLocaleDateString()}</p>}
                        </td>
                        <td className="px-4 py-3 min-w-64">
                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Tables</span>
                              <input
                                type="number"
                                min={1}
                                value={limitDrafts[cafe.id]?.max_tables ?? ''}
                                onChange={(e) => setLimitDrafts((prev) => ({
                                  ...prev,
                                  [cafe.id]: { ...(prev[cafe.id] ?? { max_tables: '', max_branches: '' }), max_tables: e.target.value },
                                }))}
                                placeholder="Unlimited"
                                className="h-9 rounded-lg border border-border bg-paper px-2 text-xs outline-none focus:border-saffron"
                              />
                            </label>
                            <label className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Branches</span>
                              <input
                                type="number"
                                min={1}
                                value={limitDrafts[cafe.id]?.max_branches ?? ''}
                                onChange={(e) => setLimitDrafts((prev) => ({
                                  ...prev,
                                  [cafe.id]: { ...(prev[cafe.id] ?? { max_tables: '', max_branches: '' }), max_branches: e.target.value },
                                }))}
                                placeholder="Unlimited"
                                className="h-9 rounded-lg border border-border bg-paper px-2 text-xs outline-none focus:border-saffron"
                              />
                            </label>
                          </div>
                          <div className="mt-3 flex items-center gap-3">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input 
                                type="checkbox"
                                checked={limitDrafts[cafe.id]?.allow_translation ?? false}
                                onChange={(e) => setLimitDrafts((prev) => ({
                                  ...prev,
                                  [cafe.id]: { ...(prev[cafe.id] ?? { max_tables: '', max_branches: '', allow_translation: false }), allow_translation: e.target.checked },
                                }))}
                                className="w-4 h-4 accent-saffron"
                              />
                              <span className="text-xs font-semibold text-ink-soft">Allow Google Translate</span>
                            </label>
                          </div>
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              onClick={() => saveLimits(cafe)}
                              disabled={actionLoading === `limits-${cafe.id}`}
                              className="h-8 rounded-lg bg-saffron px-3 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:bg-saffron-dark transition-colors disabled:opacity-60"
                            >
                              {actionLoading === `limits-${cafe.id}` ? <Loader2 size={12} className="animate-spin" /> : <WalletCards size={12} />} Save
                            </button>
                            <p className="text-[11px] text-ink-soft">Blank = unlimited</p>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${cafe.is_active ? 'bg-forest/10 text-forest border-forest/20' : 'bg-crimson-light text-crimson border-crimson/20'}`}>
                            {cafe.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2 flex-wrap">
                            <button
                              onClick={() => setManagePlanTarget(cafe)}
                              className="min-h-8 rounded-lg border border-saffron/30 px-2.5 text-xs font-semibold text-saffron inline-flex items-center gap-1 hover:bg-saffron/5 transition-colors"
                              title="Renew Access & recharge"
                            >
                              <WalletCards size={13} /> Renew Access
                            </button>
                            <button
                              onClick={() => copyUrl(cafe)}
                              className="min-h-8 rounded-lg border border-border px-2.5 text-xs font-semibold text-ink-soft inline-flex items-center gap-1 hover:bg-paper-dark transition-colors"
                              title="Copy cafe login URL"
                            >
                              <Copy size={13} /> {copiedCafeId === cafe.id ? 'Copied!' : 'Login URL'}
                            </button>
                            <button
                              onClick={() => handleResend(cafe)}
                              disabled={actionLoading === `resend-${cafe.id}`}
                              className="min-h-8 rounded-lg border border-border px-2.5 text-xs font-semibold text-ink-soft inline-flex items-center gap-1 hover:bg-paper-dark transition-colors disabled:opacity-60"
                              title="Re-send welcome email"
                            >
                              {actionLoading === `resend-${cafe.id}` ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} Resend
                            </button>
                            <button
                              onClick={() => handleToggle(cafe)}
                              disabled={actionLoading === cafe.id}
                              className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-60 ${cafe.is_active ? 'border-crimson/30 text-crimson hover:bg-crimson-light' : 'border-forest/30 text-forest hover:bg-forest-light'}`}
                              title={cafe.is_active ? 'Deactivate cafe' : 'Activate cafe'}
                            >
                              {actionLoading === cafe.id ? <Loader2 size={13} className="animate-spin" /> : <Power size={13} />}
                              {cafe.is_active ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              onClick={() => setDeleteTarget(cafe)}
                              disabled={actionLoading === cafe.id}
                              className="min-h-8 rounded-lg border border-crimson/30 px-2.5 text-xs font-semibold text-crimson inline-flex items-center gap-1 disabled:opacity-60 hover:bg-crimson-light transition-colors"
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        visibleRequests.length === 0 ? (
          <div className="py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-paper-dark flex items-center justify-center mx-auto mb-4">
              <Check size={28} className="text-ink-soft" />
            </div>
            <p className="font-semibold text-ink text-lg">{activeTab === 'pending' ? 'No pending requests' : 'No history yet'}</p>
            <p className="text-ink-soft text-sm mt-1">
              {activeTab === 'pending' ? 'New cafe registrations will appear here.' : 'Approved and rejected requests will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper border-b border-border text-ink-soft">
                <tr>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Cafe</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Tables</th>
                  <th className="px-4 py-3">Notes</th>
                  {activeTab === 'history' && <th className="px-4 py-3">Admin Message</th>}
                  <th className="px-4 py-3">Status</th>
                  {activeTab === 'pending' && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleRequests.map((request) => (
                  <tr key={request.id} className="align-top hover:bg-paper-dark/40 transition-colors">
                    <td className="px-4 py-3 text-ink-soft whitespace-nowrap"><Clock size={14} className="inline mr-1" />{new Date(request.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 font-semibold text-ink">{request.cafe_name}</td>
                    <td className="px-4 py-3 text-ink">{request.owner_name}</td>
                    <td className="px-4 py-3 text-ink-soft min-w-52">
                      <div className="flex items-center gap-2"><Mail size={14} />{request.owner_email}</div>
                      {request.owner_phone && <div className="flex items-center gap-2 mt-1"><Phone size={14} />{request.owner_phone}</div>}
                      {request.whatsapp_number && <div className="flex items-center gap-2 mt-1"><MessageCircle size={14} />{request.whatsapp_number}</div>}
                    </td>
                    <td className="px-4 py-3 text-ink-soft min-w-40">
                      {request.location ? (
                        <LocationLink location={request.location} />
                      ) : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${planClass(request.requested_plan_tier)}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${planDotClass(request.requested_plan_tier)}`} />
                        {planLabel(request.requested_plan_tier)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{request.table_count ?? '-'}</td>
                    <td className="px-4 py-3 text-ink-soft max-w-xs">{request.notes || '-'}</td>
                    {activeTab === 'history' && (
                      <td className="px-4 py-3 text-ink-soft max-w-xs">
                        {request.admin_message ? (
                          <span className="inline-flex items-start gap-1.5"><MessageSquare size={14} className="mt-0.5 shrink-0" />{request.admin_message}</span>
                        ) : '-'}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(request.status)}`}>{request.status}</span>
                    </td>
                    {activeTab === 'pending' && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setReviewTarget(request)}
                            className="min-h-9 rounded-lg border border-saffron/30 px-3 text-xs font-semibold text-saffron inline-flex items-center gap-1 hover:bg-saffron/5 transition-colors"
                          >
                            <Eye size={14} /> Review Request
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* ── Review modal ── */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-paper rounded-xl border border-border p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-ink font-fraunces">Review Request</h2>
              <button onClick={() => setReviewTarget(null)} className="text-ink-soft hover:text-ink"><X size={20} /></button>
            </div>
            
            <div className="grid grid-cols-2 gap-4 text-sm mb-6">
              <div>
                <p className="text-xs text-ink-soft mb-1">Cafe Name</p>
                <p className="font-semibold text-ink">{reviewTarget.cafe_name}</p>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">Owner</p>
                <p className="font-semibold text-ink">{reviewTarget.owner_name}</p>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">Email</p>
                <p className="font-semibold text-ink flex items-center gap-1.5"><Mail size={14}/>{reviewTarget.owner_email}</p>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">Phone</p>
                <p className="font-semibold text-ink flex items-center gap-1.5"><Phone size={14}/>{reviewTarget.owner_phone || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">WhatsApp</p>
                <p className="font-semibold text-ink flex items-center gap-1.5"><MessageCircle size={14}/>{reviewTarget.whatsapp_number || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">Location</p>
                <p className="font-semibold text-ink flex items-center gap-1.5"><MapPin size={14}/>{reviewTarget.location || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">Requested Plan</p>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${planClass(reviewTarget.requested_plan_tier)}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${planDotClass(reviewTarget.requested_plan_tier)}`} />
                  {planLabel(reviewTarget.requested_plan_tier)}
                </span>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">Expected Tables</p>
                <p className="font-semibold text-ink">{reviewTarget.table_count ?? '-'}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-ink-soft mb-1">Notes</p>
                <p className="font-semibold text-ink p-3 rounded-lg bg-paper-dark border border-border min-h-12">{reviewTarget.notes || 'No notes provided.'}</p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button
                onClick={() => {
                  setRejectTarget(reviewTarget);
                  setRejectMessage('');
                  setReviewTarget(null);
                }}
                className="min-h-10 rounded-lg border border-crimson/30 px-4 text-sm font-semibold text-crimson hover:bg-crimson-light transition-colors"
              >
                Reject
              </button>
              <button
                onClick={() => {
                  setApproveTarget(reviewTarget);
                  setTempPassword(generatePassword());
                  setShowPassword(true);
                  setReviewTarget(null);
                }}
                className="min-h-10 rounded-lg bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-dark transition-colors"
              >
                Approve & Provision
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Approve modal ── */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-xl border border-border p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-ink">Approve {approveTarget.cafe_name}</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              A temporary password will be sent to <strong>{approveTarget.owner_email}</strong>.
              <span className={`ml-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${planClass(approveTarget.requested_plan_tier)}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${planDotClass(approveTarget.requested_plan_tier)}`} />
                {planLabel(approveTarget.requested_plan_tier)}
              </span>
              {approveTarget.table_count ? ` ${approveTarget.table_count} tables will be created automatically.` : ''}
            </p>
            <div className="mt-4 relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="Temporary password (min 8 chars)"
                className="h-11 w-full rounded-lg border border-border px-3 pr-10 outline-none focus:border-saffron text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setTempPassword(generatePassword())}
              className="mt-2 text-xs font-semibold text-saffron hover:underline"
            >
              Generate new password
            </button>
            <textarea
              value={approveMessage}
              onChange={(e) => setApproveMessage(e.target.value)}
              placeholder="Optional message to include in the approval email (e.g. next steps, onboarding notes)"
              rows={3}
              className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-saffron resize-none"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => { setApproveTarget(null); setTempPassword(''); setApproveMessage(''); }} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button
                onClick={approve}
                disabled={tempPassword.length < 8 || actionLoading === approveTarget.id}
                className="min-h-10 rounded-lg bg-forest px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60 hover:bg-forest-dark transition-colors"
              >
                {actionLoading === approveTarget.id ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Approve & Send Email
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Post-approval success ── */}
      {approvedResult && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-xl border border-border p-6 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-forest-light flex items-center justify-center mb-4">
              <Check size={24} className="text-forest" />
            </div>
            <h2 className="text-lg font-bold text-ink">Cafe approved!</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              <strong>{approvedResult.cafeName}</strong> is now active. The owner has been emailed their login details.
            </p>
            <div className="mt-4">
              <p className="text-xs font-bold text-ink-soft uppercase tracking-wide mb-1">Cafe login URL</p>
              <p className="text-xs text-ink-soft mb-2">Find it under Registered Cafes → Copy Login URL.</p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={async () => {
                  const cafe = cafes.find((c) => c.name === approvedResult.cafeName);
                  if (cafe) await copyUrl(cafe);
                  navigator.clipboard.writeText(`${window.location.origin}/cafe/`);
                  setCopiedLoginUrl(true);
                  setTimeout(() => setCopiedLoginUrl(false), 2000);
                }}
                className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink flex items-center gap-2 hover:bg-paper-dark transition-colors"
              >
                <Copy size={15} /> {copiedLoginUrl ? 'Copied!' : 'Copy URL'}
              </button>
              <button onClick={() => { setApprovedResult(null); setActiveTab('registered'); }} className="min-h-10 rounded-lg bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-dark transition-colors">
                View Registered Cafes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reject modal ── */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-xl border border-border p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-ink">Reject {rejectTarget.cafe_name}</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              A rejection email will be sent to {rejectTarget.owner_name} ({rejectTarget.owner_email}).
            </p>
            <textarea
              value={rejectMessage}
              onChange={(e) => setRejectMessage(e.target.value)}
              placeholder="Optional reason (shown in the rejection email and history)"
              rows={3}
              className="mt-4 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-crimson resize-none"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => { setRejectTarget(null); setRejectMessage(''); }} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button
                onClick={reject}
                disabled={actionLoading === rejectTarget.id}
                className="min-h-10 rounded-lg bg-crimson px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60 hover:bg-crimson/90 transition-colors"
              >
                {actionLoading === rejectTarget.id ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />} Reject & Notify
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Renew Access Modal */}
      {managePlanTarget && (
        <ManagePlanModal
          cafe={managePlanTarget}
          onClose={() => setManagePlanTarget(null)}
          onSaved={(updated) => {
            setCafes((prev) => prev.map((c) => c.id === updated.id ? updated : c));
            setManagePlanTarget(null);
          }}
        />
      )}
      {/* ── Delete modal ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-xl border border-border p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-ink">Delete {deleteTarget.name}</h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              This will permanently delete <strong>{deleteTarget.name}</strong> and all its data — menu, orders, tables, staff, customers, and settings. This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setDeleteTarget(null)} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button
                onClick={handleDelete}
                disabled={actionLoading === deleteTarget.id}
                className="min-h-10 rounded-lg bg-crimson px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60 hover:bg-crimson/90 transition-colors"
              >
                {actionLoading === deleteTarget.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
