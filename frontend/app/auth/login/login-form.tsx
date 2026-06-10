'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Lock, Loader2, AlertCircle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { RoleChip } from '@/components/shared';
import { login, getMe, type UserResponse } from '@/lib/services/authService';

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

type AppRole = 'ADMIN' | 'PLATFORM_ADMIN' | 'CAFE_OWNER' | 'STAFF' | 'CUSTOMER';

function normalizeRole(role: UserResponse['role']): AppRole {
  return role.toUpperCase() as AppRole;
}

function apiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  return raw.replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
}

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ type: 'invalid' | 'locked' | 'generic'; message: string } | null>(null);
  const [showRole, setShowRole] = useState<'ADMIN' | 'STAFF' | null>(null);

  const reason = searchParams?.get('reason');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      await login({ email, password });
      const user = await getMe();
      const uppercaseRole = normalizeRole(user.role);
      setUser({ id: user.id, cafe_id: user.cafe_id, name: user.name, email: user.email, role: uppercaseRole });
      setShowRole(uppercaseRole === 'STAFF' ? 'STAFF' : 'ADMIN');

      setTimeout(() => {
        if (uppercaseRole === 'CUSTOMER') router.push('/customer');
        else if (uppercaseRole === 'STAFF') router.push('/staff');
        else if (uppercaseRole === 'CAFE_OWNER') router.push('/owner/dashboard');
        else router.push('/admin/dashboard');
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
        <div className="w-20 h-20 bg-saffron rounded-full flex items-center justify-center mb-4 shadow-elevated overflow-hidden border-4 border-white">
          <span className="text-white font-fraunces text-2xl font-bold">CP</span>
        </div>
        <h1 className="font-fraunces text-[28px] text-ink font-semibold">SwadSync</h1>
        <p className="font-devanagari text-ink-soft text-sm mt-1 opacity-85">क्याफेप्रो नेपाल</p>
      </div>

      <div className="w-full bg-white rounded-2xl shadow-card p-6 border border-border">
        <h2 className="font-jakarta text-[22px] font-bold text-ink mb-6 text-center">Welcome back</h2>

        {reason === 'expired' && (
          <div className="mb-4 bg-turmeric-light text-ink-soft text-sm p-3 rounded-xl flex items-center gap-2 border border-turmeric">
            <AlertCircle size={16} className="text-turmeric" />
            <span>Your session expired. Please log in again.</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full h-[52px] px-4 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
            />
          </div>

          <div className="relative">
            <input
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
            <button type="button" className="text-sm font-semibold text-saffron hover:text-saffron-dark transition-colors">
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-[52px] bg-saffron text-white rounded-xl font-semibold text-base active:bg-saffron-dark transition-colors flex items-center justify-center disabled:opacity-80"
          >
            {isLoading ? <Loader2 size={24} className="animate-spin" /> : 'Log In'}
          </button>
        </form>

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
