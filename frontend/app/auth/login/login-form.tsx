'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Lock, Loader2, AlertCircle, User, ChefHat } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { RoleChip } from '@/components/shared';
import { login, getMe, type UserResponse } from '@/lib/services/authService';
import { dashboardRouteForRole, type AppRole } from '@/lib/routes';
import api from '@/lib/api';
import { clearScanSession, getScanSession } from '@/lib/qrSession';

type AuthError = {
  response?: {
    data?: {
      detail?: {
        code?: string;
        message?: string;
      };
    };
  };
};

type LoginMode = 'customer' | 'staff' | 'super_admin';

function normalizeRole(role: UserResponse['role']): AppRole {
  return role.toUpperCase() as AppRole;
}

function apiOrigin(): string {
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return '';
  }
  const raw = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  return raw.replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
}

type LoginFormProps = {
  forcedMode?: LoginMode;
  cafeId?: string;
  cafeName?: string;
  cafeLoginToken?: string;
};

export default function LoginForm({ forcedMode, cafeId, cafeName, cafeLoginToken }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, setCafeLoginToken } = useAuthStore();

  const [mode, setMode] = useState<LoginMode>(forcedMode || 'customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ type: 'invalid' | 'locked' | 'generic'; message: string } | null>(null);
  const [showRole, setShowRole] = useState<AppRole | null>(null);

  const reason = searchParams?.get('reason');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      await login({ email, password, cafe_id: cafeId || undefined });
      const user = await getMe();
      const uppercaseRole = normalizeRole(user.role);

      if (forcedMode === 'customer' && uppercaseRole !== 'CUSTOMER') {
        await import('@/lib/services/authService').then(m => m.logout().catch(() => {}));
        setError({ type: 'invalid', message: 'Staff members must use their cafe-specific login link.' });
        setIsLoading(false);
        return;
      }

      if (forcedMode === 'staff' && (uppercaseRole === 'CUSTOMER' || uppercaseRole === 'PLATFORM_ADMIN')) {
        await import('@/lib/services/authService').then(m => m.logout().catch(() => {}));
        setError({ type: 'invalid', message: 'Invalid access route for this account type.' });
        setIsLoading(false);
        return;
      }

      if (forcedMode === 'super_admin' && uppercaseRole !== 'PLATFORM_ADMIN') {
        await import('@/lib/services/authService').then(m => m.logout().catch(() => {}));
        setError({ type: 'invalid', message: 'Super admin access only.' });
        setIsLoading(false);
        return;
      }

      setUser({ id: user.id, name: user.name, email: user.email, role: uppercaseRole, cafe_id: user.cafe_id });
      if (cafeLoginToken) {
        setCafeLoginToken(cafeLoginToken);
      }
      setShowRole(uppercaseRole);

      // Re-record scan for streak if user came via QR (await so streak commits before dashboard loads)
      const qrSession = getScanSession();
      let postLoginRoute = dashboardRouteForRole(uppercaseRole);
      if (qrSession) {
        await api.post('/scans/record', { qr_token: qrSession.qrToken, table_id: qrSession.tableId });
        // Keep the QR session alive so CustomerLayout can verify access.
        // Redirect back to the specific table menu rather than the generic customer route.
        if (uppercaseRole === 'CUSTOMER') {
          postLoginRoute = `/customer/tables/${qrSession.tableId}/menu`;
        }
      }

      setTimeout(() => {
        router.push(postLoginRoute);
      }, 800);
    } catch (err) {
      const detail = (err as AuthError).response?.data?.detail;
      const code = detail?.code;

      if (code === 'ACCOUNT_LOCKED') {
        setError({ type: 'locked', message: detail?.message || 'Account locked. Contact your admin.' });
      } else if (code === 'INVALID_CREDENTIALS') {
        setError({ type: 'invalid', message: 'Invalid email or password.' });
      } else {
        setError({ type: 'generic', message: detail?.message || 'Something went wrong. Please try again.' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isStaffMode = mode === 'staff';

  return (
    <>
      <AnimatePresence>
        {showRole && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="fixed top-4 right-4 z-50"
          >
            <RoleChip role={showRole} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Logo */}
      <div className="w-full flex flex-col items-center mb-6">
        <div className="w-20 h-20 bg-saffron rounded-full flex items-center justify-center mb-4 shadow-elevated overflow-hidden border-4 border-white">
          <span className="text-white font-fraunces text-2xl font-bold">CP</span>
        </div>
        <h1 className="font-fraunces text-[28px] text-ink font-semibold">{cafeName || 'SwadSync'}</h1>
        <p className="font-devanagari text-ink-soft text-sm mt-1 opacity-85">स्वाद-सिंक</p>
      </div>

      {/* Mode toggle */}
      {!forcedMode && (
        <div className="w-full bg-paper-dark rounded-2xl p-1 flex mb-5 gap-1">
          <button
            id="login-mode-customer"
            type="button"
            onClick={() => { setMode('customer'); setError(null); }}
            className={`flex-1 h-11 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm transition-all ${
              mode === 'customer'
                ? 'bg-paper text-ink shadow-sm'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            <User size={16} />
            Customer
          </button>
          <button
            id="login-mode-staff"
            type="button"
            onClick={() => { setMode('staff'); setError(null); }}
            className={`flex-1 h-11 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm transition-all ${
              mode === 'staff'
                ? 'bg-ink text-white shadow-sm'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            <ChefHat size={16} />
            Staff / Owner
          </button>
        </div>
      )}

      <div className="w-full bg-paper rounded-2xl shadow-card p-6 border border-border">
        <motion.h2
          key={mode}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-jakarta text-[20px] font-bold text-ink mb-1 text-center"
        >
          {mode === 'super_admin' ? 'Super Admin Login' : isStaffMode ? 'Staff & Owner Login' : 'Welcome back'}
        </motion.h2>
        <p className="text-center text-xs text-ink-soft mb-5">
          {mode === 'super_admin'
            ? 'Access the global management portal.'
            : isStaffMode
              ? cafeName ? `Use your ${cafeName} work credentials.` : 'Use your work credentials provided by the admin.'
              : 'Sign in to your customer account.'}
        </p>

        {reason === 'expired' && (
          <div className="mb-4 bg-turmeric-light text-ink-soft text-sm p-3 rounded-xl flex items-center gap-2 border border-turmeric">
            <AlertCircle size={16} className="text-turmeric" />
            <span>Your session expired. Please log in again.</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode !== 'customer' ? 'Work email address' : 'Email address'}
              className="w-full h-[52px] px-4 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
            />
          </div>

          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full h-[52px] px-4 pr-12 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink transition-colors"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <div className="flex justify-end">
            <Link href="/auth/forgot-password" className="text-xs text-ink-soft hover:text-saffron transition-colors">
              Forgot password?
            </Link>
          </div>

          <button
            id="login-submit"
            type="submit"
            disabled={isLoading}
            className={`w-full h-[52px] rounded-xl font-semibold text-base transition-colors flex items-center justify-center disabled:opacity-80 ${
              mode !== 'customer'
                ? 'bg-ink text-white active:bg-ink/80'
                : 'bg-saffron text-white active:bg-saffron-dark'
            }`}
          >
            {isLoading ? <Loader2 size={24} className="animate-spin" /> : 'Log In'}
          </button>
        </form>

        {/* Customer-only extras */}
        {mode === 'customer' && (
          <>
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs font-semibold uppercase text-ink-soft">or</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <a
              href={`${apiOrigin()}/api/v1/auth/google/start`}
              className="w-full h-[52px] border border-border rounded-xl font-semibold text-ink flex items-center justify-center hover:border-saffron transition-colors"
            >
              Continue with Google
            </a>

            <p className="mt-5 text-center text-sm text-ink-soft">
              New customer?{' '}
              <Link href="/auth/register" className="font-semibold text-saffron hover:text-saffron-dark">
                Create an account
              </Link>
            </p>
          </>
        )}

        {/* Staff-only hint */}
        {isStaffMode && (
          <p className="mt-5 text-center text-xs text-ink-soft">
            Staff accounts are created by your cafe administrator.
            <br />Contact your manager if you need access.
          </p>
        )}

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`mt-4 text-sm p-3 rounded-xl border flex items-start gap-3 ${
                error.type === 'locked'
                  ? 'bg-turmeric-light text-ink-soft border-turmeric/30'
                  : 'bg-crimson-light text-crimson text-center border-crimson/20'
              }`}
            >
              {error.type === 'locked' && <Lock size={18} className="text-turmeric shrink-0 mt-0.5" />}
              <span className="text-left">{error.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}



