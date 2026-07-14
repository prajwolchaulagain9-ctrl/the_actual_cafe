'use client';

import { Suspense, useEffect, useState } from 'react';
import LoginForm from './login-form';
import { getScanSession } from '@/lib/qrSession';
import { apiOrigin } from '@/lib/url';

interface CafeInfo {
  cafe_name: string;
  logo_url: string | null;
  cafe_id: string;
}

function CustomerLoginInner() {
  const [cafeInfo, setCafeInfo] = useState<CafeInfo | null>(null);

  useEffect(() => {
    const session = getScanSession();
    if (!session?.qrToken) return;
    fetch(`${apiOrigin()}/api/v1/tables/by-qr/${session.qrToken}/cafe-info`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setCafeInfo(data); })
      .catch(() => {});
  }, []);

  return (
    <LoginForm
      forcedMode="customer"
      cafeName={cafeInfo?.cafe_name}
      cafeLogoUrl={cafeInfo?.logo_url ?? undefined}
    />
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full bg-paper rounded-2xl shadow-card p-6 border border-border">Loading...</div>}>
      <CustomerLoginInner />
    </Suspense>
  );
}
