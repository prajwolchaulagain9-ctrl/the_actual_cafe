'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertCircle, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import LoginForm from '@/app/auth/login/login-form';

type CafeResolveResponse = {
  cafe_id: string;
  cafe_name: string;
  slug: string;
  is_active: boolean;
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
      cafeLoginToken={token}
    />
  );
}

export default function CafeLoginPage() {
  return (
    <div className="min-h-screen w-full bg-paper relative flex flex-col items-center justify-center p-4">
      <div
        className="absolute inset-0 z-0 pointer-events-none opacity-[0.04]"
        style={{
          backgroundImage: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 320"><path fill="%231C1208" fill-opacity="1" d="M0,224L60,213.3C120,203,240,181,360,181.3C480,181,600,203,720,224C840,245,960,267,1080,261.3C1200,256,1320,224,1380,208L1440,192L1440,320L1380,320C1320,320,1200,320,1080,320C960,320,840,320,720,320C600,320,480,320,360,320C240,320,120,320,60,320L0,320Z"></path><path fill="%231C1208" fill-opacity="1" d="M0,160L48,176C96,192,192,224,288,208C384,192,480,128,576,133.3C672,139,768,213,864,240C960,267,1056,245,1152,213.3C1248,181,1344,139,1392,117.3L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,48,320L0,320Z"></path></svg>')`,
          backgroundPosition: 'bottom',
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <div className="z-10 w-full max-w-[390px] flex flex-col items-center">
        <Suspense fallback={<div className="w-full bg-paper rounded-2xl shadow-card p-6 border border-border">Loading...</div>}>
          <CafeLoginContent />
        </Suspense>
      </div>
    </div>
  );
}
