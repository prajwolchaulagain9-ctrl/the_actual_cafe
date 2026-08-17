/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useEffect, useState } from 'react';
import {
  Eye, EyeOff, Loader2, UserPlus, Shield, Ban, Key, CheckCircle,
  Copy, Unlock, ChevronDown, BarChart2, Phone, User, UserCog,
} from 'lucide-react';
import {
  listStaff, createStaff, updateStaffRole, deactivateStaff, unlockStaff,
  resetStaffPassword, toggleAnalyticsPermission, type StaffMember,
} from '@/lib/services/staffService';
import { useAuthStore } from '@/store/authStore';
import { Toast, ConfirmSheet, type ToastType } from '@/components/shared';

type ConfirmAction =
  | { kind: 'role'; id: string; role: string }
  | { kind: 'deactivate'; id: string }
  | { kind: 'reset'; id: string };

const ROLE_COLORS: Record<string, string> = {
  platform_admin: 'bg-purple-100 text-purple-700 border-purple-200',
  cafe_owner:     'bg-saffron/10 text-saffron border-saffron/20',
  branch_admin:   'bg-blue-100 text-blue-700 border-blue-200',
  admin:          'bg-indigo-100 text-indigo-700 border-indigo-200',
  waiter:         'bg-forest-light text-forest border-forest-light',
  kitchen_staff:  'bg-orange-100 text-orange-700 border-orange-200',
};

function RoleBadge({ role }: { role: string }) {
  const cls = ROLE_COLORS[role] || 'bg-paper-dark text-ink-soft border-border';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide border ${cls}`}>
      <Shield size={10} />
      {role.replace(/_/g, ' ')}
    </span>
  );
}

function StatusDot({ active, locked }: { active: boolean; locked: boolean }) {
  if (!active) return <span className="w-2 h-2 rounded-full bg-ink-soft/40 inline-block" />;
  if (locked)  return <span className="w-2 h-2 rounded-full bg-crimson inline-block animate-pulse" />;
  return <span className="w-2 h-2 rounded-full bg-forest inline-block" />;
}

function InitialsAvatar({ name, email }: { name: string; email: string }) {
  const letter = (name || email || '?').charAt(0).toUpperCase();
  const colors = ['bg-saffron/20 text-saffron', 'bg-forest/20 text-forest', 'bg-blue-100 text-blue-600', 'bg-purple-100 text-purple-600', 'bg-pink-100 text-pink-600'];
  const idx = (name || '').charCodeAt(0) % colors.length;
  return (
    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-fraunces font-bold text-base ${colors[idx]}`}>
      {letter}
    </div>
  );
}

export default function StaffManagement() {
  const { user } = useAuthStore();
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [pending, setPending] = useState<ConfirmAction | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [knownPasswords, setKnownPasswords] = useState<Record<string, string>>({});

  const notify = (msg: string, type: ToastType) => setToast({ msg, type });

  const [form, setForm] = useState({ name: '', role: 'waiter', password: '' });
  const [setupLink, setSetupLink] = useState<string | null>(null);

  const isOwner = user?.role === 'CAFE_OWNER' || user?.role === 'BRANCH_ADMIN' || user?.role === 'PLATFORM_ADMIN';
  const canViewStaffPasswords = user?.role === 'CAFE_OWNER';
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

  useEffect(() => { loadStaff(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSetupLink(null);
    try {
      const response = await createStaff({
        name: form.name, role: form.role, password: form.password,
      });
      const createdStaff = response.staff;
      const password = response.password || createdStaff.password || form.password;
      if (createdStaff?.id && password) {
        setKnownPasswords(current => ({ ...current, [createdStaff.id]: password }));
        setVisiblePasswords(current => ({ ...current, [createdStaff.id]: true }));
      }
      setForm({ name: '', role: 'waiter', password: '' });
      setShowForm(false);
      notify('Staff account created successfully.', 'success');
      await loadStaff();
    } catch (e: unknown) {
      setError((e as any).response?.data?.detail?.message || 'Failed to create staff');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = (id: string, role: string) => setPending({ kind: 'role', id, role });

  const confirmRoleChange = async () => {
    if (!pending || pending.kind !== 'role') return;
    try {
      await updateStaffRole(pending.id, pending.role.toLowerCase());
      await loadStaff();
      notify('Role updated.', 'success');
    } catch (e: unknown) {
      notify((e as any).response?.data?.detail?.message || 'Failed to update role', 'error');
    }
  };

  const handleDeactivate = (id: string) => setPending({ kind: 'deactivate', id });

  const confirmDeactivate = async () => {
    if (!pending || pending.kind !== 'deactivate') return;
    try {
      await deactivateStaff(pending.id);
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

  const handleResetPassword = (id: string) => setPending({ kind: 'reset', id });

  const confirmResetPassword = async () => {
    if (!pending || pending.kind !== 'reset') return;
    try {
      const res = await resetStaffPassword(pending.id);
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

  const confirmConfig = pending
    ? pending.kind === 'role'
      ? { title: 'Change Role', description: `Are you sure you want to change this user's role to "${pending.role}"?`, label: 'Change Role' }
      : pending.kind === 'deactivate'
        ? { title: 'Deactivate Account', description: 'Are you sure? This staff member will no longer be able to sign in.', label: 'Deactivate' }
        : { title: 'Reset Password', description: 'Generate a new one-time password setup link for this user?', label: 'Generate Link' }
    : null;

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 size={28} className="animate-spin text-saffron" />
    </div>
  );

  const activeCount = staffList.filter(s => s.is_active).length;

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full pb-24">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="font-fraunces text-2xl font-bold text-ink">Staff Management</h1>
          <p className="text-ink-soft text-sm mt-1">
            {staffList.length} members · {activeCount} active
          </p>
        </div>
        <button
          onClick={() => setShowForm(v => !v)}
          className="flex items-center gap-2 bg-saffron text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-saffron/90 transition-colors shadow-sm shrink-0"
        >
          <UserPlus size={16} />
          {showForm ? 'Cancel' : 'Add Staff'}
        </button>
      </div>

      {/* Invite Link Banner */}
      {setupLink && (
        <div className="mb-6 p-4 bg-forest/5 border border-forest/20 rounded-2xl flex flex-col gap-3">
          <div className="flex items-center gap-2 text-forest font-semibold text-sm">
            <CheckCircle size={18} /> Password setup link generated
          </div>
          <p className="text-xs text-ink-soft">Share this link with the staff member. It expires in 24 hours.</p>
          <div className="flex gap-2">
            <input readOnly value={setupLink} className="flex-1 rounded-xl border border-border px-3 py-2 text-xs outline-none bg-paper text-ink-soft font-mono" />
            <button
              onClick={() => { navigator.clipboard.writeText(setupLink); notify('Link copied!', 'success'); }}
              className="px-4 py-2 bg-forest text-white rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-forest/90 transition-colors shrink-0"
            >
              <Copy size={15} /> Copy
            </button>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mb-6 p-4 bg-crimson/5 border border-crimson/20 text-crimson text-sm rounded-2xl">
          {error}
        </div>
      )}

      {/* Add Staff Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-paper border border-border rounded-2xl p-5 mb-6 shadow-sm"
        >
          <h2 className="font-fraunces text-lg font-bold text-ink mb-4 flex items-center gap-2">
            <UserCog size={18} className="text-saffron" /> New Staff Account
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink-soft">Full Name *</label>
              <input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Sita Sharma"
                className="h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron text-sm bg-paper"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink-soft">Role *</label>
              <div className="relative">
                <select
                  value={form.role}
                  onChange={e => setForm({ ...form, role: e.target.value })}
                  className="w-full h-11 px-3 pr-9 rounded-xl border border-border outline-none focus:border-saffron text-sm bg-paper appearance-none"
                >
                  <option value="waiter">Waiter</option>
                  <option value="kitchen_staff">Kitchen Staff</option>
                  {canAssignBranchAdmin && <option value="branch_admin">Branch Admin</option>}
                  {isOwner && <option value="admin">Admin</option>}
                </select>
                <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
              </div>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-ink-soft">Temporary Password *</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 8 characters"
                  className="w-full h-11 px-3 pr-10 rounded-xl border border-border outline-none focus:border-saffron text-sm bg-paper"
                  required
                />
                <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 bg-saffron text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-saffron/90 transition-colors disabled:opacity-60"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
              {submitting ? 'Creating…' : 'Create Account'}
            </button>
          </div>
        </form>
      )}

      {/* Staff Cards */}
      {staffList.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-saffron/10 flex items-center justify-center mb-4">
            <UserPlus size={28} className="text-saffron" />
          </div>
          <h2 className="font-fraunces text-xl font-bold text-ink mb-1">No staff yet</h2>
          <p className="text-ink-soft text-sm mb-6 max-w-xs">Add your first team member to start managing shifts and access.</p>
          <button onClick={() => setShowForm(true)} className="flex items-center gap-2 bg-saffron text-white px-5 py-2.5 rounded-xl text-sm font-semibold">
            <UserPlus size={16} /> Add First Staff
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {staffList.map(staff => {
            const isLocked = !!(staff.locked_until && new Date(staff.locked_until) > new Date());
            const isSelf = staff.id === user?.id;
            const isPlatformAdmin = staff.role === 'platform_admin';
            const canEdit = isOwner && !isSelf && !isPlatformAdmin;
            const knownPassword = knownPasswords[staff.id] || staff.password || null;
            const isPasswordVisible = !!visiblePasswords[staff.id];

            return (
              <div key={staff.id} className="group bg-paper rounded-2xl border border-border shadow-sm p-4 hover:border-saffron/30 hover:shadow-md transition-all">
                <div className="flex items-center gap-3">
                  <InitialsAvatar name={staff.name} email={staff.staff_id || ''} />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-ink text-sm leading-tight truncate">{staff.name}</p>
                      {isSelf && (
                        <span className="text-[10px] bg-saffron/10 text-saffron border border-saffron/20 rounded-full px-2 py-0.5 font-bold">You</span>
                      )}
                      <StatusDot active={staff.is_active} locked={isLocked} />
                      <span className="text-[11px] text-ink-soft">
                        {!staff.is_active ? 'Deactivated' : isLocked ? 'Locked' : 'Active'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                      {staff.staff_id && <span className="flex items-center gap-1 text-xs text-ink-soft"><User size={11} />{staff.staff_id}</span>}
                      {staff.phone && <span className="flex items-center gap-1 text-xs text-ink-soft"><Phone size={11} />{staff.phone}</span>}
                    </div>
                    {canViewStaffPasswords && <div className="flex items-center gap-1.5 mt-2 text-xs">
                      <Key size={11} className="text-ink-soft" />
                      <span className="text-ink-soft">Password:</span>
                      {knownPassword ? (
                        <>
                          <span className="font-mono text-ink tracking-wider">
                            {isPasswordVisible ? knownPassword : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setVisiblePasswords(current => ({ ...current, [staff.id]: !isPasswordVisible }))}
                            title={isPasswordVisible ? 'Hide password' : 'Show password'}
                            aria-label={isPasswordVisible ? `Hide ${staff.name}'s password` : `Show ${staff.name}'s password`}
                            className="p-1 rounded-md text-ink-soft hover:text-saffron hover:bg-saffron/10 transition-colors"
                          >
                            {isPasswordVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        </>
                      ) : (
                        <span className="text-ink-soft/70 italic">Not available — use reset link</span>
                      )}
                    </div>}
                  </div>

                  {/* Role badge / selector */}
                  <div className="hidden sm:block shrink-0">
                    {canEdit ? (
                      <div className="relative">
                        <select
                          value={staff.role}
                          onChange={e => handleRoleChange(staff.id, e.target.value)}
                          className={`pr-7 pl-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide border appearance-none outline-none cursor-pointer ${ROLE_COLORS[staff.role] || 'bg-paper-dark text-ink-soft border-border'}`}
                        >
                          <option value="waiter">Waiter</option>
                          <option value="kitchen_staff">Kitchen Staff</option>
                          {canAssignBranchAdmin && <option value="branch_admin">Branch Admin</option>}
                          {isOwner && <option value="admin">Admin</option>}
                        </select>
                        <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-60" />
                      </div>
                    ) : (
                      <RoleBadge role={staff.role} />
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-0.5 ml-1">
                    {/* Analytics toggle — admin only */}
                    {isOwner && staff.role === 'admin' && (
                      <button
                        onClick={() => handleToggleAnalytics(staff.id, staff.can_view_analytics)}
                        title={staff.can_view_analytics ? 'Disable analytics access' : 'Enable analytics access'}
                        className={`p-2 rounded-xl transition-colors ${staff.can_view_analytics ? 'text-forest bg-forest/10' : 'text-ink-soft hover:bg-paper-dark'}`}
                      >
                        {staff.can_view_analytics ? <BarChart2 size={16} /> : <EyeOff size={16} />}
                      </button>
                    )}
                    {canEdit && staff.is_active && (
                      <>
                        <button onClick={() => handleResetPassword(staff.id)} title="Generate password reset link"
                          className="p-2 rounded-xl text-ink-soft hover:text-saffron hover:bg-saffron/10 transition-colors">
                          <Key size={16} />
                        </button>
                        {isLocked && (
                          <button onClick={() => handleUnlock(staff.id)} title="Unlock account"
                            className="p-2 rounded-xl text-ink-soft hover:text-forest hover:bg-forest/10 transition-colors">
                            <Unlock size={16} />
                          </button>
                        )}
                        <button onClick={() => handleDeactivate(staff.id)} title="Deactivate account"
                          className="p-2 rounded-xl text-ink-soft hover:text-crimson hover:bg-crimson/10 transition-colors">
                          <Ban size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Mobile role badge row */}
                <div className="sm:hidden mt-3 pt-3 border-t border-border flex items-center justify-between">
                  <RoleBadge role={staff.role} />
                  {canEdit && (
                    <div className="relative">
                      <select
                        value={staff.role}
                        onChange={e => handleRoleChange(staff.id, e.target.value)}
                        className="text-xs border border-border rounded-lg px-2 py-1 bg-paper outline-none focus:border-saffron"
                      >
                        <option value="waiter">Waiter</option>
                        <option value="kitchen_staff">Kitchen Staff</option>
                        {canAssignBranchAdmin && <option value="branch_admin">Branch Admin</option>}
                        {isOwner && <option value="admin">Admin</option>}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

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
