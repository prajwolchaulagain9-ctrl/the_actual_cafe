'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Loader2, Mail, MapPin, MessageCircle, MessageSquare, Phone, RefreshCw, Trash2, X } from 'lucide-react';
import { approveCafeRequest, listCafeRequests, rejectCafeRequest, type CafeRequest, type CafeRequestStatus } from '@/lib/services/cafeRequestService';
import { deleteCafe, listCafes, type CafeListItem } from '@/lib/services/cafeService';

type ErrorShape = { response?: { data?: { error?: { message?: string }; detail?: { message?: string } } } };

function statusClass(status: CafeRequestStatus) {
  if (status === 'approved') return 'bg-forest/10 text-forest border-forest/20';
  if (status === 'rejected') return 'bg-crimson-light text-crimson border-crimson/20';
  return 'bg-turmeric-light text-turmeric border-turmeric/20';
}

export default function SuperAdminCafesPage() {
  const [activeTab, setActiveTab] = useState<'pending' | 'history' | 'registered'>('pending');
  const [requests, setRequests] = useState<CafeRequest[]>([]);
  const [cafes, setCafes] = useState<CafeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<CafeRequest | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [approveMessage, setApproveMessage] = useState('');
  const [rejectTarget, setRejectTarget] = useState<CafeRequest | null>(null);
  const [rejectMessage, setRejectMessage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CafeListItem | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqs, cafeList] = await Promise.all([listCafeRequests(), listCafes()]);
      setRequests(reqs);
      setCafes(cafeList);
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visibleRequests = useMemo(() => {
    if (activeTab === 'pending') return requests.filter((request) => request.status === 'pending');
    return requests.filter((request) => request.status !== 'pending');
  }, [activeTab, requests]);

  const approve = async () => {
    if (!approveTarget) return;
    setActionLoading(approveTarget.id);
    setError(null);
    try {
      await approveCafeRequest(approveTarget.id, tempPassword, approveMessage);
      setApproveTarget(null);
      setTempPassword('');
      setApproveMessage('');
      await load();
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Approval failed.');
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
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Reject failed.');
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
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Delete failed.');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto pb-20">
      <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink font-fraunces">Cafe Management</h1>
          <p className="mt-2 text-ink-soft">Review onboarding requests and manage registered cafes.</p>
        </div>
        <button onClick={load} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink flex items-center justify-center gap-2 bg-paper">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="mb-5 inline-flex rounded-lg border border-border bg-paper p-1">
        <button onClick={() => setActiveTab('pending')} className={`px-4 py-2 rounded-md text-sm font-semibold ${activeTab === 'pending' ? 'bg-saffron text-white' : 'text-ink-soft'}`}>Pending</button>
        <button onClick={() => setActiveTab('history')} className={`px-4 py-2 rounded-md text-sm font-semibold ${activeTab === 'history' ? 'bg-saffron text-white' : 'text-ink-soft'}`}>Approved / Rejected</button>
        <button onClick={() => setActiveTab('registered')} className={`px-4 py-2 rounded-md text-sm font-semibold ${activeTab === 'registered' ? 'bg-saffron text-white' : 'text-ink-soft'}`}>Registered Cafes</button>
      </div>

      {error && <div className="mb-5 rounded-lg border border-crimson/20 bg-crimson-light px-4 py-3 text-sm text-crimson">{error}</div>}

      {activeTab === 'registered' ? (
        <div className="bg-paper border border-border rounded-lg overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-10 flex justify-center text-saffron"><Loader2 className="animate-spin" /></div>
          ) : cafes.length === 0 ? (
            <div className="p-10 text-center text-ink-soft">No registered cafes.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-paper border-b border-border text-ink-soft">
                  <tr>
                    <th className="px-4 py-3">Registered</th>
                    <th className="px-4 py-3">Cafe</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">Users</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {cafes.map((cafe) => (
                    <tr key={cafe.id} className="align-top">
                      <td className="px-4 py-3 text-ink-soft whitespace-nowrap"><Clock size={14} className="inline mr-1" /> {new Date(cafe.created_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3 font-semibold text-ink">{cafe.name}</td>
                      <td className="px-4 py-3 text-ink">{cafe.owner_name || '-'}<br /><span className="text-ink-soft text-xs">{cafe.owner_email || ''}</span></td>
                      <td className="px-4 py-3 text-ink-soft">{cafe.user_count}</td>
                      <td className="px-4 py-3"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${cafe.is_active ? 'bg-forest/10 text-forest border-forest/20' : 'bg-crimson-light text-crimson border-crimson/20'}`}>{cafe.is_active ? 'Active' : 'Inactive'}</span></td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setDeleteTarget(cafe)} disabled={actionLoading === cafe.id} className="min-h-9 rounded-lg border border-crimson/30 px-3 text-xs font-semibold text-crimson inline-flex items-center gap-1 disabled:opacity-60">
                          <Trash2 size={14} /> Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper border-b border-border text-ink-soft">
                <tr>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Cafe</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Notes</th>
                  {activeTab === 'history' && <th className="px-4 py-3">Admin Message</th>}
                  <th className="px-4 py-3">Status</th>
                  {activeTab === 'pending' && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleRequests.map((request) => (
                  <tr key={request.id} className="align-top">
                    <td className="px-4 py-3 text-ink-soft whitespace-nowrap"><Clock size={14} className="inline mr-1" /> {new Date(request.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 font-semibold text-ink">{request.cafe_name}</td>
                    <td className="px-4 py-3 text-ink">{request.owner_name}</td>
                    <td className="px-4 py-3 text-ink-soft min-w-56">
                      <div className="flex items-center gap-2"><Mail size={14} /> {request.owner_email}</div>
                      {request.owner_phone && <div className="flex items-center gap-2 mt-1"><Phone size={14} /> {request.owner_phone}</div>}
                      {request.whatsapp_number && <div className="flex items-center gap-2 mt-1"><MessageCircle size={14} /> {request.whatsapp_number}</div>}
                    </td>
                    <td className="px-4 py-3 text-ink-soft min-w-44">
                      {request.location ? (
                        <span className="inline-flex items-start gap-2">
                          <MapPin size={14} className="mt-0.5 shrink-0" /> {request.location}
                        </span>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-3 text-ink-soft max-w-xs">{request.notes || '-'}</td>
                    {activeTab === 'history' && (
                      <td className="px-4 py-3 text-ink-soft max-w-xs">
                        {request.admin_message ? (
                          <span className="inline-flex items-start gap-1.5">
                            <MessageSquare size={14} className="mt-0.5 shrink-0" /> {request.admin_message}
                          </span>
                        ) : '-'}
                      </td>
                    )}
                    <td className="px-4 py-3"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(request.status)}`}>{request.status}</span></td>
                    {activeTab === 'pending' && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setApproveTarget(request)} disabled={actionLoading === request.id} className="min-h-9 rounded-lg bg-forest px-3 text-xs font-semibold text-white inline-flex items-center gap-1 disabled:opacity-60">
                            <Check size={14} /> Approve
                          </button>
                          <button onClick={() => { setRejectTarget(request); setRejectMessage(''); }} disabled={actionLoading === request.id} className="min-h-9 rounded-lg border border-crimson/30 px-3 text-xs font-semibold text-crimson inline-flex items-center gap-1 disabled:opacity-60">
                            <X size={14} /> Reject
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      {approveTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-lg border border-border p-5 shadow-xl">
            <h2 className="text-lg font-bold text-ink">Approve {approveTarget.cafe_name}</h2>
            <p className="mt-2 text-sm text-ink-soft">Set a temporary password for {approveTarget.owner_email}. Share it through your normal sales handoff if email delivery is not configured.</p>
            <input type="password" value={tempPassword} onChange={(e) => setTempPassword(e.target.value)} placeholder="Temporary password" className="mt-4 h-11 w-full rounded-lg border border-border px-3 outline-none focus:border-saffron" />
            <textarea value={approveMessage} onChange={(e) => setApproveMessage(e.target.value)} placeholder="Optional message to include in the approval email (e.g. next steps)" rows={3} className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-saffron resize-none" />
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => { setApproveTarget(null); setTempPassword(''); setApproveMessage(''); }} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button onClick={approve} disabled={tempPassword.length < 8 || actionLoading === approveTarget.id} className="min-h-10 rounded-lg bg-forest px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60">
                {actionLoading === approveTarget.id ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-lg border border-border p-5 shadow-xl">
            <h2 className="text-lg font-bold text-ink">Reject {rejectTarget.cafe_name}</h2>
            <p className="mt-2 text-sm text-ink-soft">Are you sure you want to reject the request from {rejectTarget.owner_name} ({rejectTarget.owner_email})?</p>
            <textarea value={rejectMessage} onChange={(e) => setRejectMessage(e.target.value)} placeholder="Optional reason for rejection (visible in history)" rows={3} className="mt-4 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-crimson resize-none" />
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => { setRejectTarget(null); setRejectMessage(''); }} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button onClick={reject} disabled={actionLoading === rejectTarget.id} className="min-h-10 rounded-lg bg-crimson px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60">
                {actionLoading === rejectTarget.id ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />} Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-paper rounded-lg border border-border p-5 shadow-xl">
            <h2 className="text-lg font-bold text-ink">Delete {deleteTarget.name}</h2>
            <p className="mt-2 text-sm text-ink-soft">This will permanently delete <strong>{deleteTarget.name}</strong> and all its data — menu, orders, tables, staff, customers, and settings. This cannot be undone.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setDeleteTarget(null)} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button onClick={handleDelete} disabled={actionLoading === deleteTarget.id} className="min-h-10 rounded-lg bg-crimson px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60">
                {actionLoading === deleteTarget.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
