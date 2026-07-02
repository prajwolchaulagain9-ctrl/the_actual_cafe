'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen w-full bg-paper flex flex-col items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col items-center text-center max-w-sm"
      >
        <div className="text-7xl mb-6 select-none bg-crimson-light w-28 h-28 flex items-center justify-center rounded-full shadow-inner">
          <AlertTriangle size={48} className="text-crimson" />
        </div>

        <h1 className="font-fraunces text-2xl text-ink mb-2">Something went wrong</h1>
        <p className="text-ink-soft text-sm mb-8 max-w-xs">
          We hit a snag in the kitchen. Please try again.
        </p>

        <button
          onClick={reset}
          className="inline-flex items-center gap-2 bg-saffron text-white px-6 py-3 rounded-pill font-semibold text-sm hover:bg-saffron-dark shadow-card transition-colors"
        >
          <RefreshCw size={16} />
          Try again
        </button>
      </motion.div>
    </div>
  );
}
