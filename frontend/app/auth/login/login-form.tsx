'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Lock, Loader2, AlertCircle, User, ChefHat } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { RoleChip } from '@/components/shared';
import { login, staffLogin, getMe, type UserResponse } from '@/lib/services/authService';
import { setActiveBranchId } from '@/lib/services/cafeService';
import { dashboardRouteForRole, type AppRole } from '@/lib/routes';
import { apiOrigin } from '@/lib/url';
import api from '@/lib/api';
import { getScanSession } from '@/lib/qrSession';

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


type LoginFormProps = {
  forcedMode?: LoginMode;
  cafeId?: string;
  cafeName?: string;
  cafeLogoUrl?: string;
  cafeLoginToken?: string;
};

export default function LoginForm({ forcedMode, cafeId, cafeName, cafeLogoUrl, cafeLoginToken }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, setCafeLoginToken } = useAuthStore();

  const [mode, setMode] = useState<LoginMode>(forcedMode || 'customer');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ type: 'invalid' | 'locked' | 'generic'; message: string } | null>(null);
  const [showRole, setShowRole] = useState<AppRole | null>(null);
  const [showEmailLogin, setShowEmailLogin] = useState(false);

  const reason = searchParams?.get('reason');
  const next = searchParams?.get('next');
  const hasQrSession = !!getScanSession();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (mode === 'staff' && identifier && !identifier.includes('@')) {
        if (!cafeId) {
          setError({ type: 'invalid', message: 'Staff must use the cafe-specific login link.' });
          setIsLoading(false);
          return;
        }
        await staffLogin({ staff_id: identifier, password, cafe_id: cafeId });
      } else {
        await login({ email: identifier, password, cafe_id: cafeId || undefined, intent: mode === 'customer' ? 'customer' : 'staff' });
      }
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
      setActiveBranchId(user.cafe_id || null);
      if (cafeLoginToken) {
        setCafeLoginToken(cafeLoginToken);
      }
      setShowRole(uppercaseRole);

      const qrSession = getScanSession();
      let postLoginRoute = dashboardRouteForRole(uppercaseRole);
      if (qrSession) {
        await api.post('/scans/record', { qr_token: qrSession.qrToken, table_id: qrSession.tableId });
        if (uppercaseRole === 'CUSTOMER') {
          postLoginRoute = next && next.startsWith('/') ? next : `/customer/tables/${qrSession.tableId}/menu`;
        } else if (next && next.startsWith('/')) {
          postLoginRoute = next;
        }
      } else if (next && next.startsWith('/')) {
        postLoginRoute = next;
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
      } else if (code === 'CONFLICT') {
        setError({
          type: 'invalid',
          message: detail?.message || 'This Google account is already linked to another role. Use customer login for table access, or owner/staff login for the dashboard.',
        });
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

      <div className="w-full flex flex-col items-center mb-8">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, type: 'spring' }}
          className="relative w-16 h-16 sm:w-24 sm:h-24 bg-gradient-to-br from-saffron-light to-saffron rounded-2xl sm:rounded-3xl flex items-center justify-center mb-3 sm:mb-5 shadow-[0_8px_30px_#92400E4D] overflow-hidden border border-white/20 rotate-3 hover:rotate-0 transition-transform duration-300"
        >
          {cafeLogoUrl ? (
            <Image src={cafeLogoUrl} alt={cafeName || 'Cafe Logo'} fill sizes="(max-width: 640px) 64px, 96px" className="object-cover" />
          ) : (
            <span className="text-white font-fraunces text-xl sm:text-3xl font-bold tracking-tight">
              {cafeName ? cafeName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'CP'}
            </span>
          )}
        </motion.div>
        <motion.h1
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="font-fraunces text-2xl sm:text-[32px] text-ink font-bold tracking-tight"
        >
          {cafeName || 'Welcome'}
        </motion.h1>
      </div>

      {!forcedMode && (
        <>
        <motion.div 
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="w-full bg-paper-dark/60 backdrop-blur-sm rounded-2xl p-1.5 flex mb-3 gap-1.5 shadow-inner"
        >
          <button
            id="login-mode-customer"
            type="button"
            onClick={() => { setMode('customer'); setError(null); }}
            className={`flex-1 h-12 rounded-xl flex items-center justify-center gap-2 font-bold text-sm transition-all duration-300 ${
              mode === 'customer'
                ? 'bg-paper text-ink shadow-[0_2px_10px_rgba(0,0,0,0.06)]'
                : 'text-ink-soft hover:text-ink hover:bg-paper/50'
            }`}
          >
            <User size={18} />
            Customer login
          </button>
          <button
            id="login-mode-staff"
            type="button"
            onClick={() => { setMode('staff'); setError(null); }}
            className={`flex-1 h-12 rounded-xl flex items-center justify-center gap-2 font-bold text-sm transition-all duration-300 ${
              mode === 'staff'
                ? 'bg-ink text-white shadow-[0_4px_12px_rgba(0,0,0,0.15)]'
                : 'text-ink-soft hover:text-ink hover:bg-paper/50'
            }`}
          >
            <ChefHat size={18} />
            Owner / staff login
          </button>
        </motion.div>
        <p className="mb-8 text-center text-xs text-ink-soft">
          Customer login is for table/menu access. Owner/staff login is for the cafe dashboard and internal tools.
        </p>
        </>
      )}

      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="w-full bg-paper/90 backdrop-blur-xl rounded-[2rem] shadow-[0_8px_40px_rgba(0,0,0,0.06)] p-8 sm:p-10 border border-border/60 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-saffron/5 rounded-full blur-3xl -z-10" />
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-turmeric/5 rounded-full blur-3xl -z-10" />

        <motion.h2
          key={mode}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-fraunces text-2xl sm:text-[28px] font-bold text-ink mb-2 text-center tracking-tight"
        >
          {mode === 'super_admin' ? 'Super Admin Login' : isStaffMode ? 'Staff & Owner Login' : 'Welcome Back'}
        </motion.h2>
        <p className="text-center text-sm font-medium text-ink-soft mb-8">
          {mode === 'super_admin'
            ? 'Access the global management portal.'
            : isStaffMode
              ? cafeName ? `Use your ${cafeName} work credentials.` : 'Use your work credentials provided by the admin.'
              : 'Sign in to place orders, earn rewards, and track your food.'}
        </p>

        {reason === 'expired' && (
          <div className="mb-6 bg-turmeric-light/50 text-ink-soft text-sm p-4 rounded-xl flex items-center gap-3 border border-turmeric/30 shadow-sm">
            <AlertCircle size={18} className="text-turmeric shrink-0" />
            <span className="font-medium">Your session expired. Please log in again.</span>
          </div>
        )}

        {mode === 'customer' && !showEmailLogin ? (
          <>
            {hasQrSession && (
              <button
                type="button"
                onClick={() => {
                  router.push(next && next.startsWith('/') ? next : `/customer/tables/${getScanSession()!.tableId}/menu`);
                }}
                className="w-full h-14 rounded-2xl font-bold text-base bg-gradient-to-r from-saffron to-saffron-dark text-white shadow-[0_8px_24px_#92400E40] hover:shadow-[0_12px_30px_#92400E59] hover:-translate-y-0.5 transition-all duration-300 flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                Continue as Guest
              </button>
            )}

            {hasQrSession && (
              <p className="mt-3 text-center text-xs text-ink-soft">
                No login needed — browse the menu and order right away.
              </p>
            )}

            <div className={`${hasQrSession ? 'mt-5' : ''} flex items-center gap-4`}>
              {hasQrSession && <div className="h-px flex-1 bg-border/60" />}
              {hasQrSession && <span className="text-xs font-bold uppercase text-ink-soft tracking-widest">or sign in for rewards</span>}
              {hasQrSession && <div className="h-px flex-1 bg-border/60" />}
            </div>

            <a
              href={`${apiOrigin()}/api/v1/auth/google/start?intent=customer${next && next.startsWith('/') ? `&next=${encodeURIComponent(next)}` : ''}`}
              className={`${hasQrSession ? 'mt-5' : ''} w-full h-14 bg-white border border-border/80 rounded-2xl font-bold text-ink flex items-center justify-center hover:border-border-strong hover:bg-paper-dark transition-all duration-300 shadow-sm hover:shadow-md group`}
            >
              <svg className="w-5 h-5 mr-3 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </a>

            <p className="mt-4 text-center text-xs text-ink-soft">
              Sign in to earn loyalty points and track past orders.
            </p>

            <button
              type="button"
              onClick={() => setShowEmailLogin(true)}
              className="mt-6 w-full text-center text-sm font-medium text-ink-soft hover:text-saffron transition-colors"
            >
              Sign in with email instead
            </button>
          </>
        ) : (
          <>
            {mode === 'customer' && showEmailLogin && (
              <button
                type="button"
                onClick={() => setShowEmailLogin(false)}
                className="mb-5 text-sm font-medium text-ink-soft hover:text-saffron transition-colors"
              >
                &larr; Back to quick sign-in
              </button>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink-soft uppercase tracking-wider ml-1" htmlFor="login-email">
                  {mode === 'staff' ? 'Email or Staff ID' : 'Email Address'}
                </label>
                <input
                  id="login-email"
                  type={mode === 'staff' && !identifier.includes('@') ? 'text' : 'email'}
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value.trim())}
                  placeholder={mode !== 'customer' ? 'name@cafe.com or S001' : 'you@example.com'}
                  className="w-full h-14 px-5 rounded-2xl bg-paper-dark/40 border border-transparent focus:bg-paper focus:border-saffron focus:ring-4 focus:ring-saffron/10 hover:bg-paper-dark/60 outline-none transition-all duration-300 text-base font-medium shadow-sm placeholder:text-ink-soft/50"
                />
              </div>

              <div className="space-y-1.5 relative">
                <label className="text-xs font-bold text-ink-soft uppercase tracking-wider ml-1" htmlFor="login-password">Password</label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-14 px-5 pr-14 rounded-2xl bg-paper-dark/40 border border-transparent focus:bg-paper focus:border-saffron focus:ring-4 focus:ring-saffron/10 hover:bg-paper-dark/60 outline-none transition-all duration-300 text-base font-medium shadow-sm placeholder:text-ink-soft/50 tracking-wider"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-ink-soft hover:bg-paper-dark hover:text-ink transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Link href="/auth/forgot-password" className="text-sm font-semibold text-ink-soft hover:text-saffron transition-colors">
                  Forgot password?
                </Link>
              </div>

              <button
                id="login-submit"
                type="submit"
                disabled={isLoading}
                className={`w-full h-14 mt-2 rounded-2xl font-bold text-base transition-all duration-300 flex items-center justify-center disabled:opacity-80 disabled:scale-100 active:scale-[0.98] ${
                  mode !== 'customer'
                    ? 'bg-ink text-white hover:bg-ink/90 shadow-[0_8px_20px_rgba(28,18,8,0.15)] hover:shadow-[0_12px_24px_rgba(28,18,8,0.2)]'
                    : 'bg-gradient-to-r from-saffron to-saffron-dark text-white shadow-[0_8px_24px_#92400E40] hover:shadow-[0_12px_30px_#92400E59] hover:-translate-y-0.5'
                }`}
              >
                {isLoading ? <Loader2 size={24} className="animate-spin" /> : 'Log In'}
              </button>
            </form>

            {isStaffMode && (
              <p className="mt-8 text-center text-sm font-medium text-ink-soft">
                Staff accounts are created by your cafe admin.
                <br />Contact your manager if you need access.
              </p>
            )}
          </>
        )}

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.3 }}
              className={`mt-6 text-sm p-4 rounded-2xl border flex items-start gap-3 font-medium shadow-sm ${
                error.type === 'locked'
                  ? 'bg-turmeric-light/40 text-ink-soft border-turmeric/30'
                  : 'bg-crimson-light/40 text-crimson text-left border-crimson/20'
              }`}
            >
              {error.type === 'locked' ? (
                <Lock size={20} className="text-turmeric shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={20} className="text-crimson shrink-0 mt-0.5" />
              )}
              <span className="text-left leading-snug">{error.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
}
