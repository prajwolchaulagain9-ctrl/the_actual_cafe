'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Loader2, Mail, MapPin, MessageCircle, Phone, RefreshCw, X } from 'lucide-react';
import { approveCafeRequest, listCafeRequests, rejectCafeRequest, type CafeRequest, type CafeRequestStatus } from '@/lib/services/cafeRequestService';

type ErrorShape = { response?: { data?: { error?: { message?: string }; detail?: { message?: string } } } };

function statusClass(status: CafeRequestStatus) {
  if (status === 'approved') return 'bg-green-50 text-green-700 border-green-200';
  if (status === 'rejected') return 'bg-red-50 text-red-700 border-red-200';
  return 'bg-amber-50 text-amber-700 border-amber-200';
}

export default function SuperAdminCafesPage() {
  const [requests, setRequests] = useState<CafeRequest[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<CafeRequest | null>(null);
  const [tempPassword, setTempPassword] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setRequests(await listCafeRequests());
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Failed to load cafe requests.');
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
      await approveCafeRequest(approveTarget.id, tempPassword);
      setApproveTarget(null);
      setTempPassword('');
      await load();
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Approval failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const reject = async (request: CafeRequest) => {
    if (!confirm(`Reject request for ${request.cafe_name}?`)) return;
    setActionLoading(request.id);
    setError(null);
    try {
      await rejectCafeRequest(request.id);
      await load();
    } catch (err) {
      const typed = err as ErrorShape;
      setError(typed.response?.data?.error?.message || typed.response?.data?.detail?.message || 'Reject failed.');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto pb-20">
      <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink font-fraunces">Cafe Requests</h1>
          <p className="mt-2 text-ink-soft">Review cafe onboarding requests before activating paid workspaces.</p>
        </div>
        <button onClick={load} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink flex items-center justify-center gap-2 bg-white">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="mb-5 inline-flex rounded-lg border border-border bg-white p-1">
        <button onClick={() => setActiveTab('pending')} className={`px-4 py-2 rounded-md text-sm font-semibold ${activeTab === 'pending' ? 'bg-saffron text-white' : 'text-ink-soft'}`}>Pending</button>
        <button onClick={() => setActiveTab('history')} className={`px-4 py-2 rounded-md text-sm font-semibold ${activeTab === 'history' ? 'bg-saffron text-white' : 'text-ink-soft'}`}>Approved / Rejected</button>
      </div>

      {error && <div className="mb-5 rounded-lg border border-crimson/20 bg-crimson-light px-4 py-3 text-sm text-crimson">{error}</div>}

      <div className="bg-white border border-border rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-10 flex justify-center text-saffron"><Loader2 className="animate-spin" /></div>
        ) : visibleRequests.length === 0 ? (
          <div className="p-10 text-center text-ink-soft">No {activeTab === 'pending' ? 'pending' : 'processed'} cafe requests.</div>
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
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${request.location.split(',')[0]?.trim()}&mlon=${request.location.split(',')[1]?.trim()}#map=18/${request.location.split(',')[0]?.trim()}/${request.location.split(',')[1]?.trim()}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-start gap-2 font-semibold text-saffron hover:text-ink"
                        >
                          <MapPin size={14} className="mt-0.5 shrink-0" /> View map
                        </a>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-3 text-ink-soft max-w-xs">{request.notes || '-'}</td>
                    <td className="px-4 py-3"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass(request.status)}`}>{request.status}</span></td>
                    {activeTab === 'pending' && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setApproveTarget(request)} disabled={actionLoading === request.id} className="min-h-9 rounded-lg bg-forest px-3 text-xs font-semibold text-white inline-flex items-center gap-1 disabled:opacity-60">
                            <Check size={14} /> Approve
                          </button>
                          <button onClick={() => reject(request)} disabled={actionLoading === request.id} className="min-h-9 rounded-lg border border-crimson/30 px-3 text-xs font-semibold text-crimson inline-flex items-center gap-1 disabled:opacity-60">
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
      </div>

      {approveTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-lg border border-border p-5 shadow-xl">
            <h2 className="text-lg font-bold text-ink">Approve {approveTarget.cafe_name}</h2>
            <p className="mt-2 text-sm text-ink-soft">Set a temporary password for {approveTarget.owner_email}. Share it through your normal sales handoff if email delivery is not configured.</p>
            <input type="password" value={tempPassword} onChange={(e) => setTempPassword(e.target.value)} placeholder="Temporary password" className="mt-4 h-11 w-full rounded-lg border border-border px-3 outline-none focus:border-saffron" />
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => { setApproveTarget(null); setTempPassword(''); }} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold text-ink">Cancel</button>
              <button onClick={approve} disabled={tempPassword.length < 8 || actionLoading === approveTarget.id} className="min-h-10 rounded-lg bg-forest px-4 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60">
                {actionLoading === approveTarget.id ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
