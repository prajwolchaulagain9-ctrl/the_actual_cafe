'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getMe, registerCustomer, type UserResponse } from '@/lib/services/authService';
import { useAuthStore } from '@/store/authStore';
import { dashboardRouteForRole, type AppRole } from '@/lib/routes';

type AuthError = {
  response?: {
    data?: {
      detail?: {
        message?: string;
      };
    };
  };
};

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

export default function RegisterForm() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      await registerCustomer({ name, email, phone: phone || undefined, password });
      const user = await getMe();
      setUser({
        id: user.id,
        cafe_id: user.cafe_id,
        name: user.name,
        email: user.email,
        role: normalizeRole(user.role),
      });
      router.push(dashboardRouteForRole(user.role));
    } catch (err) {
      const message = (err as AuthError).response?.data?.detail?.message;
      setError(message || 'Registration failed. Please check your details and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="w-full flex flex-col items-center mb-8">
        <div className="w-20 h-20 bg-saffron rounded-full flex items-center justify-center mb-4 shadow-elevated overflow-hidden border-4 border-white">
          <span className="text-white font-fraunces text-2xl font-bold">CP</span>
        </div>
        <h1 className="font-fraunces text-[28px] text-ink font-semibold">Create account</h1>
        <p className="font-devanagari text-ink-soft text-sm mt-1 opacity-85">स्वाद-सिंक</p>
      </div>

      <div className="w-full bg-white rounded-2xl shadow-card p-6 border border-border">
        <form onSubmit={handleRegister} className="space-y-4">
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Full name"
            className="w-full h-[52px] px-4 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email address"
            className="w-full h-[52px] px-4 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
          />
          <input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="Nepal mobile number"
            className="w-full h-[52px] px-4 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
            className="w-full h-[52px] px-4 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
          />

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-[52px] bg-saffron text-white rounded-xl font-semibold text-base active:bg-saffron-dark transition-colors flex items-center justify-center disabled:opacity-80"
          >
            {isLoading ? <Loader2 size={24} className="animate-spin" /> : 'Create account'}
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

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mt-4 text-sm p-3 rounded-xl border flex items-start gap-3 bg-crimson-light text-crimson border-crimson/20"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="mt-5 text-center text-sm text-ink-soft">
          Already have an account?{' '}
          <Link href="/auth/login" className="font-semibold text-saffron hover:text-saffron-dark">
            Log in
          </Link>
        </p>
      </div>
    </>
  );
}
