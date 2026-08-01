'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { apiOrigin } from '@/lib/url';

export default function SetPasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('New password must be different from your temporary password.');
      return;
    }

    setLoading(true);
    try {
      const token = Cookies.get('access_token');
      const res = await fetch(`${apiOrigin()}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || data.message || 'Failed to change password.');
        return;
      }

      // Re-login to get a fresh token without force_password_change flag
      // For now, clear cookie and redirect to login
      Cookies.remove('access_token');
      Cookies.remove('refresh_token');
      router.replace('/auth/login');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full bg-paper rounded-2xl shadow-card p-6 border border-border">
      <div className="text-center mb-6">
        <h1 className="font-fraunces text-2xl font-bold text-ink">
          Set Your Password
        </h1>
        <p className="text-ink/60 text-sm mt-2">
          Your account requires a new password before you can continue.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-ink/80 mb-1">
            Temporary Password
          </label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-saffron/50 focus:border-saffron outline-none"
            placeholder="Enter your temporary password"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-ink/80 mb-1">
            New Password
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-saffron/50 focus:border-saffron outline-none"
            placeholder="At least 8 characters"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-ink/80 mb-1">
            Confirm New Password
          </label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-saffron/50 focus:border-saffron outline-none"
            placeholder="Re-enter your new password"
          />
        </div>

        {error && (
          <p className="text-red-600 text-sm bg-red-50 px-3 py-2 rounded-lg">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 bg-saffron text-white font-medium rounded-lg hover:bg-saffron/90 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Updating...' : 'Set New Password'}
        </button>
      </form>
    </div>
  );
}
