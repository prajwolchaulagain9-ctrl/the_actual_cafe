'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, Lock, Loader2, ShieldCheck } from 'lucide-react';
import zxcvbn from 'zxcvbn';
import { changePassword } from '@/lib/services/authService';
import { logoutRouteForRole } from '@/lib/routes';
import { useAuthStore } from '@/store/authStore';

function strengthColor(score: number): string {
  switch (score) {
    case 0:
    case 1:
      return 'bg-crimson';
    case 2:
      return 'bg-turmeric';
    case 3:
      return 'bg-saffron';
    case 4:
      return 'bg-forest';
    default:
      return 'bg-border';
  }
}

function strengthLabel(score: number): string {
  switch (score) {
    case 0:
    case 1:
      return 'Weak';
    case 2:
      return 'Fair';
    case 3:
      return 'Good';
    case 4:
      return 'Strong';
    default:
      return 'Unknown';
  }
}

function strengthTextColor(score: number): string {
  switch (score) {
    case 0:
    case 1:
      return 'text-crimson';
    case 2:
      return 'text-turmeric';
    case 3:
      return 'text-saffron';
    case 4:
      return 'text-forest';
    default:
      return 'text-ink-soft';
  }
}

export default function OwnerSecurityPage() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const cafeLoginToken = useAuthStore.getState().cafeLoginToken;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const score = useMemo(() => (newPassword ? zxcvbn(newPassword).score : 0), [newPassword]);
  const strengthBars = [0, 1, 2, 3];
  const canSubmit = Boolean(currentPassword && newPassword && confirmPassword && newPassword === confirmPassword && !isSaving);
  const passwordMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.');
      return;
    }

    setIsSaving(true);
    try {
      await changePassword({ current_password: currentPassword, new_password: newPassword });
      setSuccess('Password changed. Signing you out now.');
      const role = user?.role;
      logout();
      router.replace(logoutRouteForRole(role, cafeLoginToken));
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string | { message?: string } } } }).response?.data?.detail;
      const message = typeof detail === 'object' ? detail?.message : detail;
      setError(message || 'Failed to change password. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-4 md:p-8 w-full max-w-5xl mx-auto pb-20 font-jakarta">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink font-fraunces">Change Password</h1>
        <p className="text-sm text-ink-soft mt-1">Update the account you use for the owner portal. This logs out every device.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)] gap-6">
        <form onSubmit={handleSubmit} className="bg-paper border border-border rounded-2xl p-5 md:p-6 shadow-card">
          <div className="flex items-start gap-3 mb-5">
            <div className="w-11 h-11 rounded-2xl bg-saffron/10 flex items-center justify-center shrink-0">
              <Lock size={20} className="text-saffron" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">Account security</h2>
              <p className="text-sm text-ink-soft mt-0.5">Use a strong password and make sure you remember the new one before submitting.</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-crimson/20 bg-crimson-light px-4 py-3 text-sm text-crimson">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 rounded-xl border border-forest/20 bg-forest/10 px-4 py-3 text-sm text-forest flex items-start gap-2">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="space-y-4">
            <label className="block text-sm font-semibold text-ink">
              Current password
              <div className="relative mt-1">
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  className="w-full h-12 px-4 pr-12 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((value) => !value)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink transition-colors"
                  aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                >
                  {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            <label className="block text-sm font-semibold text-ink">
              New password
              <div className="relative mt-1">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="w-full h-12 px-4 pr-12 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((value) => !value)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink transition-colors"
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {newPassword && (
              <div className="rounded-xl border border-border bg-paper-dark/50 p-4">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-ink-soft/60">Strength</span>
                  <span className={`text-xs font-semibold ${strengthTextColor(score)}`}>{strengthLabel(score)}</span>
                </div>
                <div className="flex gap-1.5 h-1.5 mb-3">
                  {strengthBars.map((level) => (
                    <div
                      key={level}
                      className={`flex-1 rounded-full transition-colors ${score > level || (score === 0 && level === 0) ? strengthColor(score) : 'bg-border'}`}
                    />
                  ))}
                </div>
                <p className="text-xs text-ink-soft leading-relaxed">
                  Recommended: 8+ characters, one uppercase letter, one number, and one special character.
                </p>
              </div>
            )}

            <label className="block text-sm font-semibold text-ink">
              Confirm new password
              <div className="relative mt-1">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className={`w-full h-12 px-4 pr-12 rounded-xl border outline-none transition-colors text-base focus:ring-1 ${passwordMismatch ? 'border-crimson focus:border-crimson focus:ring-crimson' : 'border-border focus:border-saffron focus:ring-saffron'}`}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((value) => !value)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink transition-colors"
                  aria-label={showConfirmPassword ? 'Hide password confirmation' : 'Show password confirmation'}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {passwordMismatch && <span className="mt-1 block text-xs font-medium text-crimson">Passwords do not match.</span>}
            </label>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                disabled={!canSubmit}
                className="h-11 px-5 rounded-xl bg-saffron text-white text-sm font-bold hover:bg-saffron-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                {isSaving ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                {isSaving ? 'Updating...' : 'Change password'}
              </button>
              <button
                type="button"
                onClick={() => router.back()}
                className="h-11 px-5 rounded-xl border border-border text-sm font-semibold text-ink hover:bg-paper-dark transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>

        <aside className="bg-paper border border-border rounded-2xl p-5 md:p-6 shadow-card h-fit">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-2xl bg-saffron/10 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} className="text-saffron" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">Before you submit</h2>
              <p className="text-xs text-ink-soft mt-0.5">Password changes are immediate.</p>
            </div>
          </div>

          <ul className="space-y-3 text-sm text-ink-soft">
            <li className="flex items-start gap-2">
              <CheckCircle2 size={16} className="text-forest mt-0.5 shrink-0" />
              <span>All signed-in sessions for this account are revoked.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 size={16} className="text-forest mt-0.5 shrink-0" />
              <span>You will be sent back to the owner login screen after saving.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 size={16} className="text-forest mt-0.5 shrink-0" />
              <span>Your new password cannot reuse one of your last three passwords.</span>
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
