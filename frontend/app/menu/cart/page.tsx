'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCartStore } from '@/store/cartStore';

export default function CartPage() {
  const router = useRouter();
  const { tableId, qrToken } = useCartStore();

  useEffect(() => {
    if (tableId) {
      const params = new URLSearchParams();
      if (qrToken) params.set('qr', qrToken);
      params.set('checkout', '1');
      router.replace(`/customer/tables/${tableId}/menu?${params.toString()}`);
      return;
    }
    router.replace('/customer/menu?checkout=1');
  }, [qrToken, router, tableId]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-ink-soft">
      Opening checkout...
    </div>
  );
}
