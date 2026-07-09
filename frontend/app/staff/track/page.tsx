'use client';
import { useState } from 'react';
import { Search } from 'lucide-react';
import dynamic from 'next/dynamic';

const OrderTracker = dynamic(() => import('@/components/shared/OrderTracker'), { ssr: false });

export default function StaffTrackOrderPage() {
  const [input, setInput] = useState('');
  const [orderId, setOrderId] = useState<string | null>(null);

  const search = () => {
    const trimmed = input.trim();
    if (trimmed.length >= 8) setOrderId(trimmed);
  };

  return (
    <div className="min-h-screen bg-paper font-jakarta">
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border">
        <h1 className="font-fraunces text-2xl font-bold text-ink">Track Order</h1>
        <p className="text-ink-soft text-sm mt-1">Enter an order ID to see its live status.</p>
      </div>

      <div className="max-w-lg mx-auto p-5">
        <div className="flex gap-2 mb-6">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && search()}
            placeholder="Paste order ID…"
            className="flex-1 h-11 px-4 rounded-xl border border-border focus:border-saffron outline-none text-sm bg-paper text-ink"
          />
          <button onClick={search}
            className="h-11 px-4 rounded-xl bg-saffron text-white font-semibold flex items-center gap-2 text-sm hover:bg-saffron/90 transition-colors">
            <Search size={16} /> Track
          </button>
        </div>

        {orderId && <OrderTracker orderId={orderId} />}
      </div>
    </div>
  );
}
