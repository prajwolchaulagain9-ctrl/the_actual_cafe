'use client';

import { RefreshCw } from 'lucide-react';

interface LoadErrorProps {
  message?: string;
  onRetry?: () => void;
}

/** Compact inline error banner for failed data loads, themed to match the app. */
export default function LoadError({ message = 'Could not load this data. Please try again.', onRetry }: LoadErrorProps) {
  return (
    <div className="p-4 bg-crimson-light text-crimson rounded-xl border border-crimson-light text-sm flex items-center justify-between gap-3">
      <span>{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="inline-flex items-center gap-1.5 font-bold underline shrink-0">
          <RefreshCw size={14} /> Retry
        </button>
      )}
    </div>
  );
}
