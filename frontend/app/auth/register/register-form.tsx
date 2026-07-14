'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getMe, registerCustomer, type UserResponse } from '@/lib/services/authService';
import { useAuthStore } from '@/store/authStore';
import { dashboardRouteForRole, type AppRole } from '@/lib/routes';
import { apiOrigin } from '@/lib/url';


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

const PHONE_PATTERN = /^(97|98)\d{8}$/;

export default function RegisterForm() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const fieldErrors = {
    name: touched.name && name.length > 0 && name.length < 2 ? 'Name must be at least 2 characters' : null,
    email: touched.email && email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address' : null,
    phone: touched.phone && phone.length > 0 && !PHONE_PATTERN.test(phone) ? 'Enter 10-digit number starting with 97 or 98' : null,
    password: touched.password && password.length > 0 && password.length < 8 ? 'Password must be at least 8 characters' : null,
  };

  const handleBlur = (field: string) => setTouched((prev) => ({ ...prev, [field]: true }));

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      await registerCustomer({ name, email, phone: phone || undefined, password });
      const user = await getMe();
      setUser({
        id: user.id,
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

  const inputClass = (field: keyof typeof fieldErrors) =>
    `w-full h-[52px] px-4 rounded-xl border outline-none transition-colors text-base ${
      fieldErrors[field] ? 'border-crimson focus:border-crimson focus:ring-1 focus:ring-crimson' : 'border-border focus:border-saffron focus:ring-1 focus:ring-saffron'
    }`;

  return (
    <>
      <div className="w-full flex flex-col items-center mb-8">
        <div className="w-20 h-20 bg-saffron rounded-full flex items-center justify-center mb-4 shadow-elevated overflow-hidden border-4 border-white">
          <span className="text-white font-fraunces text-2xl font-bold">SL</span>
        </div>
        <h1 className="font-fraunces text-[28px] text-ink font-semibold">Create account</h1>
      </div>

      <div className="w-full bg-paper rounded-2xl shadow-card p-6 border border-border">
        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-sm font-semibold text-ink mb-1.5">Full name</label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => handleBlur('name')}
              placeholder="e.g. Aarav Sharma"
              className={inputClass('name')}
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-crimson">{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-semibold text-ink mb-1.5">Email address</label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              onBlur={() => handleBlur('email')}
              placeholder="you@example.com"
              className={inputClass('email')}
            />
            {fieldErrors.email && <p className="mt-1 text-xs text-crimson">{fieldErrors.email}</p>}
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-sm font-semibold text-ink mb-1.5">
              Phone number <span className="font-normal text-ink-soft">(optional)</span>
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
              onBlur={() => handleBlur('phone')}
              placeholder="98XXXXXXXX"
              pattern="(97|98)\d{8}"
              className={inputClass('phone')}
            />
            <p className="mt-1 text-xs text-ink-soft">
              {fieldErrors.phone || '10-digit Nepal mobile (starts with 97 or 98)'}
            </p>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-semibold text-ink mb-1.5">Password</label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                onBlur={() => handleBlur('password')}
                placeholder="At least 8 characters"
                className={`${inputClass('password')} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-soft hover:text-ink transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {fieldErrors.password && <p className="mt-1 text-xs text-crimson">{fieldErrors.password}</p>}
            {!fieldErrors.password && password.length >= 8 && (
              <p className="mt-1 text-xs text-forest">Password strength: good</p>
            )}
          </div>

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
          href={`${apiOrigin()}/api/v1/auth/google/start?intent=customer`}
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
