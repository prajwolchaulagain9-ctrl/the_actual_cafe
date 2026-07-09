/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, UserPlus, Shield, Ban, Key, CheckCircle, Copy, Unlock } from 'lucide-react';
import { listStaff, createStaff, updateStaffRole, deactivateStaff, unlockStaff, resetStaffPassword, toggleAnalyticsPermission, type StaffMember } from '@/lib/services/staffService';
import { useAuthStore } from '@/store/authStore';
import { Toast, ConfirmSheet, type ToastType } from '@/components/shared';

type ConfirmAction =
  | { kind: 'role'; id: string; role: string }
  | { kind: 'deactivate'; id: string }
  | { kind: 'reset'; id: string };

export default function StaffManagement() {
  const { user } = useAuthStore();
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [pending, setPending] = useState<ConfirmAction | null>(null);

  const notify = (msg: string, type: ToastType) => setToast({ msg, type });

  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'waiter', password: '' });
  const [setupLink, setSetupLink] = useState<string | null>(null);

  const isOwner = user?.role === 'CAFE_OWNER' || user?.role === 'BRANCH_ADMIN' || user?.role === 'PLATFORM_ADMIN';
  const canAssignBranchAdmin = user?.role === 'CAFE_OWNER' || user?.role === 'PLATFORM_ADMIN';

  const loadStaff = async () => {
    try {
      const data = await listStaff();
      setStaffList(data);
    } catch (e: unknown) {
      setError((e as any).response?.data?.detail?.message || 'Failed to load staff');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSetupLink(null);
    try {
      await createStaff({ name: form.name, email: form.email, role: form.role, password: form.password, ...(form.phone.trim() ? { phone: form.phone.trim() } : {}) });
      setForm({ name: '', email: '', phone: '', role: 'waiter', password: '' });
      notify('Staff account created.', 'success');
      await loadStaff();
    } catch (e: unknown) {
      setError((e as any).response?.data?.detail?.message || 'Failed to create staff');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (id: string, role: string) => {
    setPending({ kind: 'role', id, role });
  };

  const confirmRoleChange = async () => {
    if (!pending || pending.kind !== 'role') return;
    const { id, role } = pending;
    try {
      await updateStaffRole(id, role.toLowerCase());
      await loadStaff();
      notify('Role updated.', 'success');
    } catch (e: unknown) {
      notify((e as any).response?.data?.detail?.message || 'Failed to update role', 'error');
    }
  };

  const handleDeactivate = async (id: string) => {
    setPending({ kind: 'deactivate', id });
  };

  const confirmDeactivate = async () => {
    if (!pending || pending.kind !== 'deactivate') return;
    const { id } = pending;
    try {
      await deactivateStaff(id);
      await loadStaff();
      notify('Account deactivated.', 'success');
    } catch (e: unknown) {
      notify((e as any).response?.data?.detail?.message || 'Failed to deactivate account', 'error');
    }
  };

  const handleUnlock = async (id: string) => {
    try {
      await unlockStaff(id);
      await loadStaff();
      notify('Account unlocked.', 'success');
    } catch (e: unknown) {
      notify((e as any).response?.data?.detail?.message || 'Failed to unlock account', 'error');
    }
  };

  const handleResetPassword = async (id: string) => {
    setPending({ kind: 'reset', id });
  };

  const confirmResetPassword = async () => {
    if (!pending || pending.kind !== 'reset') return;
    const { id } = pending;
    try {
      const res = await resetStaffPassword(id);
      setSetupLink(`${window.location.origin}${res.setup_link}`);
      notify('Password setup link generated.', 'success');
    } catch (e: unknown) {
      notify((e as any).response?.data?.detail?.message || 'Failed to reset password', 'error');
    }
  };

  const handleToggleAnalytics = async (id: string, current: boolean) => {
    try {
      await toggleAnalyticsPermission(id, !current);
      await loadStaff();
      notify('Analytics permission updated.', 'success');
    } catch (e: unknown) {
      notify((e as any).response?.data?.detail?.message || 'Failed to update analytics permission', 'error');
    }
  };

  const runConfirmedAction = async () => {
    if (!pending) return;
    if (pending.kind === 'role') await confirmRoleChange();
    else if (pending.kind === 'deactivate') await confirmDeactivate();
    else if (pending.kind === 'reset') await confirmResetPassword();
    setPending(null);
  };

  if (loading) return <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-saffron" /></div>;

  const confirmConfig = pending
    ? pending.kind === 'role'
      ? { title: 'Change role', description: `Are you sure you want to change this user's role to ${pending.role}?`, label: 'Change role' }
      : pending.kind === 'deactivate'
        ? { title: 'Deactivate account', description: 'Are you sure you want to deactivate this account? They will no longer be able to sign in.', label: 'Deactivate' }
        : { title: 'Reset password', description: 'Generate a new password setup link for this user?', label: 'Generate link' }
    : null;

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full pb-20">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Staff Management</h1>
        <p className="text-sm text-ink-soft mt-1">Manage cafe staff, roles, and permissions.</p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-crimson-light text-crimson rounded-lg border border-crimson-light">
          {error}
        </div>
      )}

      {setupLink && (
        <div className="mb-6 p-5 bg-forest-light border border-forest-light rounded-lg flex flex-col gap-3">
          <div className="flex items-center gap-2 text-forest-dark font-semibold">
            <CheckCircle size={20} />
            Action Successful
          </div>
          <p className="text-sm text-forest">Please share this secure setup link with the staff member. It expires in 24 hours.</p>
          <div className="flex gap-2">
            <input readOnly value={setupLink} className="flex-1 rounded border border-forest-light px-3 py-2 text-sm outline-none bg-paper text-forest-dark" />
            <button
              onClick={() => { navigator.clipboard.writeText(setupLink); notify('Link copied to clipboard.', 'success'); }}
              className="px-4 py-2 bg-forest text-white rounded text-sm font-semibold flex items-center gap-2 hover:bg-forest-dark transition-colors"
            >
              <Copy size={16} /> Copy
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleCreate} className="bg-paper border border-border rounded-lg p-5 mb-8">
        <h2 className="text-lg font-semibold text-ink mb-4 flex items-center gap-2"><UserPlus size={18} /> Add New Staff</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink-soft">Full Name</label>
            <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="h-10 px-3 rounded border border-border outline-none focus:border-saffron text-sm" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink-soft">Email</label>
            <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="h-10 px-3 rounded border border-border outline-none focus:border-saffron text-sm" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink-soft">Phone (optional)</label>
            <input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="h-10 px-3 rounded border border-border outline-none focus:border-saffron text-sm" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink-soft">Role</label>
            <select value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="h-10 px-3 rounded border border-border outline-none focus:border-saffron text-sm bg-paper">
              <option value="waiter">Waiter</option>
              <option value="kitchen_staff">Kitchen</option>
              {canAssignBranchAdmin && <option value="branch_admin">Branch Admin</option>}
              {isOwner && <option value="admin">Admin</option>}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink-soft">Password</label>
            <input type="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} className="h-10 px-3 rounded border border-border outline-none focus:border-saffron text-sm" required />
          </div>
          <button disabled={submitting} type="submit" className="h-10 bg-forest text-white rounded font-semibold text-sm flex items-center justify-center gap-2 hover:bg-forest-light transition-colors">
            {submitting ? <Loader2 size={16} className="animate-spin" /> : 'Create Account'}
          </button>
        </div>
      </form>

      <div className="bg-paper border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-ink-soft font-semibold border-b border-border">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                {isOwner && <th className="px-4 py-3">Analytics</th>}
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {staffList.map(staff => (
                <tr key={staff.id} className="hover:bg-paper/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{staff.name}</div>
                    <div className="text-xs text-ink-soft">{staff.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    {isOwner && staff.id !== user?.id && staff.role !== 'platform_admin' ? (
                        <select
                          value={staff.role}
                          onChange={(e) => handleRoleChange(staff.id, e.target.value)}
                          className="text-xs border border-border rounded px-2 py-1 bg-paper outline-none focus:border-saffron"
                        >
                          <option value="waiter">Waiter</option>
                          <option value="kitchen_staff">Kitchen</option>
                          {canAssignBranchAdmin && <option value="branch_admin">Branch Admin</option>}
                          {isOwner && <option value="admin">Admin</option>}
                        </select>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-paper-dark text-ink border border-border">
                        <Shield size={12} /> {staff.role.replace('_', ' ').toUpperCase()}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {staff.is_active ? (
                      staff.locked_until && new Date(staff.locked_until) > new Date() ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-crimson-light text-crimson border border-crimson-light">
                          Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-forest-light text-forest border border-forest-light">
                          Active
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-paper-dark text-ink-soft border border-border">
                        Deactivated
                      </span>
                    )}
                  </td>
                  {isOwner && (
                    <td className="px-4 py-3">
                      {staff.role === 'admin' ? (
                        <button
                          onClick={() => handleToggleAnalytics(staff.id, staff.can_view_analytics)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                            staff.can_view_analytics
                              ? 'bg-forest-light text-forest border-forest-light hover:bg-forest-light'
                              : 'bg-paper-dark text-ink-soft border-border hover:bg-border'
                          }`}
                        >
                          {staff.can_view_analytics ? <Eye size={12} /> : <EyeOff size={12} />}
                          {staff.can_view_analytics ? 'Enabled' : 'Disabled'}
                        </button>
                      ) : (
                        <span className="text-xs text-ink-soft">&mdash;</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {staff.is_active && staff.id !== user?.id && staff.role !== 'platform_admin' && (
                        <>
                          <button onClick={() => handleResetPassword(staff.id)} className="p-1.5 text-ink-soft hover:text-saffron hover:bg-saffron/10 rounded transition-colors" title="Reset Password">
                            <Key size={16} />
                          </button>
                          {staff.locked_until && new Date(staff.locked_until) > new Date() && (
                            <button onClick={() => handleUnlock(staff.id)} className="p-1.5 text-ink-soft hover:text-forest hover:bg-forest-light rounded transition-colors" title="Unlock Account">
                              <Unlock size={16} />
                            </button>
                          )}
                          <button onClick={() => handleDeactivate(staff.id)} className="p-1.5 text-ink-soft hover:text-crimson hover:bg-crimson-light rounded transition-colors" title="Deactivate Account">
                            <Ban size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {confirmConfig && (
        <ConfirmSheet
          isOpen={!!pending}
          onClose={() => setPending(null)}
          title={confirmConfig.title}
          description={confirmConfig.description}
          dangerActionLabel={confirmConfig.label}
          onConfirm={runConfirmedAction}
        />
      )}
    </div>
  );
}
