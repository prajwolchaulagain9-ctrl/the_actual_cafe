'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import zxcvbn from 'zxcvbn';
import api from '@/lib/api';

function SetupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const score = password ? zxcvbn(password).score : 0; // 0-4
  
  const getStrengthColor = () => {
    switch(score) {
      case 0:
      case 1: return 'bg-crimson';
      case 2: return 'bg-turmeric';
      case 3: return 'bg-saffron';
      case 4: return 'bg-forest';
      default: return 'bg-border';
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) return;
    if (!token) { setError('Invalid or missing setup token.'); return; }
    
    setIsLoading(true);
    setError(null);
    try {
      await api.post('/auth/setup-password', { token, new_password: password });
      router.push('/auth/login');
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string | { message?: string } } } };
      const detail = errorObj.response?.data?.detail;
      const msg = (typeof detail === 'object' ? detail?.message : detail) || 'Failed to set password. The link may have expired.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full bg-white rounded-2xl shadow-card p-6 border border-border">
      <h2 className="font-jakarta text-[22px] font-bold text-ink mb-1 text-center">Set Your Password</h2>
      <p className="text-center text-ink-soft text-sm mb-6">
        Choose a strong password for your account.
      </p>

      {error && <p className="mb-4 text-sm text-crimson bg-crimson/10 rounded-lg px-3 py-2">{error}</p>}

      <form onSubmit={handleSetup} className="space-y-4">
        <div className="relative">
          <input 
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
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

        {password && (
          <div className="flex gap-1 h-1.5 w-full mt-2">
            {[0, 1, 2, 3].map((level) => (
              <div 
                key={level} 
                className={`flex-1 rounded-full transition-colors ${score > level || (score === 0 && level === 0) ? getStrengthColor() : 'bg-paper-dark'}`} 
              />
            ))}
          </div>
        )}

        <div>
          <input 
            type={showPassword ? "text" : "password"}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm password"
            className="w-full h-[52px] px-4 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
          />
        </div>

        <button 
          type="submit"
          disabled={isLoading || password !== confirmPassword || score < 2 || !token}
          className="w-full h-[52px] mt-2 bg-saffron text-white rounded-xl font-semibold text-base active:bg-saffron-dark transition-colors flex items-center justify-center disabled:opacity-50"
        >
          {isLoading ? <Loader2 size={24} className="animate-spin" /> : 'Set Password'}
        </button>
      </form>
    </div>
  );
}

function SetupFallback() {
  return (
    <div className="w-full bg-white rounded-2xl shadow-card p-6 border border-border">
      <h2 className="font-jakarta text-[22px] font-bold text-ink mb-1 text-center">Set Your Password</h2>
      <p className="text-center text-ink-soft text-sm">Loading setup link...</p>
    </div>
  );
}

export default function SetupPage() {
  return (
    <Suspense fallback={<SetupFallback />}>
      <SetupForm />
    </Suspense>
  );
}