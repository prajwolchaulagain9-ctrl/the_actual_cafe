'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertCircle, Loader2 } from 'lucide-react';
import Image from 'next/image';
import api from '@/lib/api';
import LoginForm from '@/app/auth/login/login-form';

type CafeResolveResponse = {
  cafe_id: string;
  cafe_name: string;
  slug: string;
  is_active: boolean;
  logo_url?: string;
};

function CafeLoginContent() {
  const params = useParams<{ token: string }>();
  const token = params?.token;
  const [cafe, setCafe] = useState<CafeResolveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    setLoading(true);
    setError(null);
    api.get<CafeResolveResponse>(`/cafe/by-login-token/${encodeURIComponent(token)}`)
      .then((res) => {
        if (!cancelled) setCafe(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          const message = err.response?.data?.detail?.message || 'Invalid cafe login link.';
          setError(message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [token]);

  if (loading) {
    return (
      <div className="w-full bg-paper rounded-2xl shadow-card p-6 border border-border flex items-center justify-center gap-3 text-ink-soft">
        <Loader2 size={22} className="animate-spin text-saffron" />
        <span className="text-sm font-semibold">Loading cafe login...</span>
      </div>
    );
  }

  if (error || !cafe || !token) {
    return (
      <div className="w-full bg-paper rounded-2xl shadow-card p-6 border border-border text-center">
        <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-crimson-light text-crimson flex items-center justify-center">
          <AlertCircle size={24} />
        </div>
        <h1 className="font-fraunces text-2xl font-semibold text-ink">Invalid Link</h1>
        <p className="mt-2 text-sm text-ink-soft">{error || 'Invalid cafe login link.'}</p>
      </div>
    );
  }

  return (
    <LoginForm
      forcedMode="staff"
      cafeId={cafe.cafe_id}
      cafeName={cafe.cafe_name}
      cafeLogoUrl={cafe.logo_url}
      cafeLoginToken={token}
    />
  );
}

export default function CafeLoginPage() {
  return (
    <div className="min-h-screen w-full flex bg-paper">
      <div className="hidden lg:flex lg:w-1/2 relative bg-ink items-center justify-center overflow-hidden">
        <div className="absolute inset-0">
          <Image 
            src="/cafe_auth_bg.png" 
            alt="Cafe Interior" 
            fill
            priority
            className="object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-ink/10" />
        </div>
        <div className="relative z-10 p-12 text-white max-w-xl flex flex-col items-center text-center mt-auto mb-20">
          <div className="w-16 h-1 bg-saffron mb-8 rounded-full" />
          <h2 className="font-fraunces text-4xl lg:text-5xl font-bold mb-6 leading-tight">Empower Your Team</h2>
          <p className="text-white/80 text-lg font-medium leading-relaxed">
            Access your staff dashboard, manage orders, and deliver exceptional service with ease.
          </p>
        </div>
      </div>
      
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-4 sm:p-8 xl:p-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-saffron/5 rounded-full blur-[100px] pointer-events-none -translate-y-1/2 translate-x-1/3" />
        
        <div className="w-full max-w-[420px] relative z-10 flex flex-col items-center">
          <Suspense fallback={<div className="w-full bg-paper rounded-3xl shadow-elevated p-8 border border-border flex items-center justify-center"><Loader2 className="animate-spin text-saffron" size={24} /></div>}>
            <CafeLoginContent />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
