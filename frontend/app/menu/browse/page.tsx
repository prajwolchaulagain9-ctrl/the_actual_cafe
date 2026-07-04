'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function BrowsePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/customer/menu');
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-ink-soft">
      Opening menu...
    </div>
  );
}
