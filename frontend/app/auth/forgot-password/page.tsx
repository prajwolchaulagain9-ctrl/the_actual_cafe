'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle, Loader2, Mail } from 'lucide-react';
import api from '@/lib/api';

type Stage = 'email' | 'code' | 'password' | 'done';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setStage('code');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Could not send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/auth/otp/verify', { email, code, purpose: 'password_reset' });
      setStage('password');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Invalid or expired code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirm) { setError('Passwords do not match.'); return; }
    setError(null);
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { email, code, new_password: newPassword });
      setStage('done');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-paper flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <Link href="/auth/login" className="inline-flex items-center gap-2 text-sm text-ink-soft hover:text-ink mb-6 transition-colors">
          <ArrowLeft size={16} /> Back to login
        </Link>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-6">
          {(['email', 'code', 'password'] as Stage[]).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                stage === s ? 'bg-saffron text-white' :
                ['email', 'code', 'password', 'done'].indexOf(stage) > i ? 'bg-forest text-white' :
                'bg-paper-dark text-ink-soft'
              }`}>{i + 1}</div>
              {i < 2 && <div className={`h-px w-8 transition-colors ${['email', 'code', 'password', 'done'].indexOf(stage) > i ? 'bg-forest' : 'bg-border'}`} />}
            </div>
          ))}
        </div>

        <div className="bg-white border border-border rounded-lg p-6 shadow-card">
          {/* ── Stage 1: Email ──────────────────────────────── */}
          {stage === 'email' && (
            <>
              <div className="w-11 h-11 rounded-lg bg-saffron-light flex items-center justify-center mb-4">
                <Mail size={22} className="text-saffron" />
              </div>
              <h1 className="font-fraunces text-2xl font-semibold text-ink">Forgot your password?</h1>
              <p className="mt-2 text-sm text-ink-soft">Enter your email and we&apos;ll send a 6-digit reset code.</p>
              <form onSubmit={handleSendCode} className="mt-5 space-y-4">
                <label className="block text-sm font-semibold text-ink">
                  Email address
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                    className="mt-1 h-11 w-full rounded-lg border border-border px-3 outline-none focus:border-saffron transition-colors"
                    placeholder="you@example.com"
                  />
                </label>
                {error && <p className="text-sm text-crimson">{error}</p>}
                <button disabled={loading} className="w-full min-h-11 rounded-lg bg-saffron text-white font-semibold flex items-center justify-center">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : 'Send reset code'}
                </button>
              </form>
            </>
          )}

          {/* ── Stage 2: OTP Code ───────────────────────────── */}
          {stage === 'code' && (
            <>
              <div className="w-11 h-11 rounded-lg bg-forest-light flex items-center justify-center mb-4">
                <span className="text-forest font-bold text-lg">#</span>
              </div>
              <h1 className="font-fraunces text-2xl font-semibold text-ink">Enter your code</h1>
              <p className="mt-2 text-sm text-ink-soft">
                We sent a 6-digit code to <strong>{email}</strong>. It expires in 10 minutes.
              </p>
              <form onSubmit={handleVerifyCode} className="mt-5 space-y-4">
                <label className="block text-sm font-semibold text-ink">
                  6-digit code
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                    autoFocus
                    className="mt-1 h-14 w-full rounded-lg border border-border px-3 outline-none focus:border-saffron text-center text-3xl font-bold tracking-widest transition-colors"
                    placeholder="000000"
                  />
                </label>
                {error && <p className="text-sm text-crimson">{error}</p>}
                <button disabled={loading || code.length !== 6} className="w-full min-h-11 rounded-lg bg-saffron text-white font-semibold flex items-center justify-center disabled:opacity-60">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : 'Verify code'}
                </button>
                <button
                  type="button"
                  onClick={() => { setCode(''); setError(null); handleSendCode({ preventDefault: () => {} } as React.FormEvent); }}
                  className="w-full text-sm text-ink-soft hover:text-ink transition-colors"
                >
                  Didn&apos;t receive it? Resend code
                </button>
              </form>
            </>
          )}

          {/* ── Stage 3: New Password ──────────────────────── */}
          {stage === 'password' && (
            <>
              <h1 className="font-fraunces text-2xl font-semibold text-ink mb-2">Set new password</h1>
              <p className="text-sm text-ink-soft mb-5">Choose a strong password — at least 8 characters.</p>
              <form onSubmit={handleResetPassword} className="space-y-4">
                <label className="block text-sm font-semibold text-ink">
                  New password
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    autoFocus
                    minLength={8}
                    className="mt-1 h-11 w-full rounded-lg border border-border px-3 outline-none focus:border-saffron transition-colors"
                    placeholder="••••••••"
                  />
                </label>
                <label className="block text-sm font-semibold text-ink">
                  Confirm password
                  <input
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    minLength={8}
                    className="mt-1 h-11 w-full rounded-lg border border-border px-3 outline-none focus:border-saffron transition-colors"
                    placeholder="••••••••"
                  />
                </label>
                {error && <p className="text-sm text-crimson">{error}</p>}
                <button disabled={loading} className="w-full min-h-11 rounded-lg bg-saffron text-white font-semibold flex items-center justify-center">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : 'Reset password'}
                </button>
              </form>
            </>
          )}

          {/* ── Stage 4: Done ──────────────────────────────── */}
          {stage === 'done' && (
            <div className="text-center py-4">
              <CheckCircle size={48} className="text-forest mx-auto mb-4" />
              <h1 className="font-fraunces text-2xl font-semibold text-ink">Password reset!</h1>
              <p className="mt-2 text-sm text-ink-soft">Your password has been updated. You can now sign in.</p>
              <button
                onClick={() => router.push('/auth/login')}
                className="mt-6 w-full min-h-11 rounded-lg bg-saffron text-white font-semibold"
              >
                Go to login
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
