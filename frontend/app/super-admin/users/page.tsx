'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Loader2, RefreshCw, Search, Users, XCircle } from 'lucide-react';
import { getPlatformUsers, type PlatformUser } from '@/lib/services/reportService';
import { ALL_PLATFORM_ROLES, ROLE_CHIP_COLORS, formatDate, roleLabel } from '@/lib/display';
import { togglePlatformUser } from '@/lib/services/reportService';
import { forgotPassword } from '@/lib/services/authService';
import { Power, RotateCcw } from 'lucide-react';


function formatRelative(iso: string | null) {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}

export default function SuperAdminUsersPage() {
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await getPlatformUsers());
    } catch {
      setError('Failed to load users. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, search, roleFilter]);

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const u of users) counts[u.role] = (counts[u.role] || 0) + 1;
    return counts;
  }, [users]);

  const handleToggle = async (user: PlatformUser) => {
    setActionLoading(`toggle-${user.id}`);
    try {
      const { is_active } = await togglePlatformUser(user.id);
      setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, is_active } : u));
    } catch {
      setError(`Failed to toggle user ${user.name}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetPassword = async (user: PlatformUser) => {
    if (!confirm(`Send password reset email to ${user.email}?`)) return;
    setActionLoading(`reset-${user.id}`);
    try {
      await forgotPassword(user.email);
      alert(`Password reset email sent to ${user.email}`);
    } catch {
      setError(`Failed to send reset email to ${user.email}`);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-paper">
      {/* Header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center">
              <Users size={18} className="text-saffron" />
            </div>
            <div>
              <h1 className="font-fraunces text-2xl font-bold text-ink leading-tight">User Management</h1>
              <p className="text-ink-soft text-sm mt-0.5 font-jakarta">All users across the Swad Link platform</p>
            </div>
          </div>
          <button
            onClick={load}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-semibold text-ink hover:bg-paper-dark transition-colors"
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      <div className="px-5 md:px-8 py-6 max-w-7xl space-y-5">

        {/* Role summary chips */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setRoleFilter('')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${roleFilter === '' ? 'bg-saffron text-white border-saffron' : 'border-border text-ink-soft hover:bg-paper-dark'}`}
          >
            All ({users.length})
          </button>
          {ALL_PLATFORM_ROLES.filter((r) => roleCounts[r]).map((role) => (
            <button
              key={role}
              onClick={() => setRoleFilter(roleFilter === role ? '' : role)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${roleFilter === role ? 'bg-saffron text-white border-saffron' : 'border-border text-ink-soft hover:bg-paper-dark'}`}
            >
              {roleLabel(role)} ({roleCounts[role]})
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="w-full h-10 pl-9 pr-4 rounded-xl border border-border text-sm text-ink placeholder:text-ink-soft/60 bg-paper outline-none focus:border-saffron transition-colors"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-crimson/20 bg-crimson-light text-crimson text-sm">
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* Table */}
        <div className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
          {loading ? (
            <div className="p-14 flex justify-center text-saffron">
              <Loader2 size={26} className="animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-14 text-center text-ink-soft">
              <Users size={32} className="mx-auto mb-3 opacity-30" />
              <p className="font-semibold text-ink">No users found</p>
              <p className="text-sm mt-1">Try adjusting your search or filter.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-paper-dark border-b border-border">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">User</th>
                    <th className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">Role</th>
                    <th className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">Cafe</th>
                    <th className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">Last Login</th>
                    <th className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider">Joined</th>
                    <th className="px-4 py-3 font-semibold text-ink-soft text-xs uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((user) => (
                    <tr key={user.id} className="hover:bg-paper-dark/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-saffron/15 flex items-center justify-center shrink-0">
                            <span className="text-saffron text-sm font-bold">
                              {user.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-ink truncate">{user.name}</p>
                            <p className="text-xs text-ink-soft truncate">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${ROLE_CHIP_COLORS[user.role] ?? 'bg-paper-dark text-ink-soft border-border'}`}>
                          {roleLabel(user.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink-soft">
                        {user.cafe_name ?? <span className="text-ink-soft/40 italic">—</span>}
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
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-ink-soft text-xs">
                          <Clock size={12} />
                          {formatRelative(user.last_login_at)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink-soft text-xs whitespace-nowrap">
                        {formatDate(user.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleResetPassword(user)}
                            disabled={actionLoading === `reset-${user.id}`}
                            className="min-h-8 rounded-lg border border-border px-2.5 text-xs font-semibold text-ink-soft inline-flex items-center gap-1 hover:bg-paper-dark transition-colors disabled:opacity-60"
                            title="Send Password Reset Email"
                          >
                            {actionLoading === `reset-${user.id}` ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} Reset
                          </button>
                          <button
                            onClick={() => handleToggle(user)}
                            disabled={actionLoading === `toggle-${user.id}`}
                            className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-60 ${user.is_active ? 'border-crimson/30 text-crimson hover:bg-crimson-light' : 'border-forest/30 text-forest hover:bg-forest-light'}`}
                            title={user.is_active ? 'Suspend Account' : 'Re-activate Account'}
                          >
                            {actionLoading === `toggle-${user.id}` ? <Loader2 size={13} className="animate-spin" /> : <Power size={13} />}
                            {user.is_active ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-4 py-3 border-t border-border bg-paper-dark">
                <p className="text-xs text-ink-soft font-jakarta">
                  Showing {filtered.length} of {users.length} users
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
