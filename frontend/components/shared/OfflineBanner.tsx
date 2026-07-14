'use client';

import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => { setOffline(false); setDismissed(false); };

    if (!navigator.onLine) setOffline(true);

    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline || dismissed) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-ink text-white px-4 py-2.5 flex items-center justify-center gap-2 text-sm font-semibold shadow-lg animate-in slide-in-from-top duration-300">
      <WifiOff size={16} className="shrink-0" />
      <span>You are offline. Some features may not work.</span>
      <button
        onClick={() => setDismissed(true)}
        className="ml-3 text-xs underline underline-offset-2 opacity-80 hover:opacity-100"
      >
        Dismiss
      </button>
    </div>
  );
}
