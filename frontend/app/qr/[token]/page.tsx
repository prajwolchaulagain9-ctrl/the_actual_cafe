'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, QrCode } from 'lucide-react';
import api from '@/lib/api';
import { resolveQr } from '@/lib/services/qrService';
import { storeScanSession } from '@/lib/qrSession';

export default function QrPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.token) return;
    resolveQr(params.token)
      .then(async (result) => {
        storeScanSession(result.table.id, result.qr_token);
        await api.post('/scans/record', { qr_token: result.qr_token, table_id: result.table.id }).catch(() => null);
        const sep = result.customer_url.includes('?') ? '&' : '?';
        router.replace(`${result.customer_url}${sep}qr=${encodeURIComponent(result.qr_token)}`);
      })
      .catch(() => setError('This QR link is invalid or no longer active.'));
  }, [params?.token, router]);

  return (
    <main className="min-h-screen bg-paper flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-paper border border-border rounded-lg p-6 text-center shadow-card">
        <div className="w-14 h-14 mx-auto rounded-lg bg-saffron-light text-saffron flex items-center justify-center mb-4">
          {error ? <QrCode size={24} /> : <Loader2 size={24} className="animate-spin" />}
        </div>
        <h1 className="font-jakarta text-xl font-bold text-ink">{error ? 'QR unavailable' : 'Opening table menu'}</h1>
        <p className="mt-2 text-sm text-ink-soft">{error || 'Please wait while we connect this table to the right cafe.'}</p>
      </div>
    </main>
  );
}
