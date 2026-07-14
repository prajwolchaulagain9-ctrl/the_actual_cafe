'use client';

import { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { usePlanContext } from '@/contexts/PlanContext';

// All features are available on all plans — this component is a passthrough.
// It exists so page components don't need to be changed when gating logic is
// added back in the future. The loading state prevents a flash of content
// while the plan tier is being fetched.

interface FeatureGateProps {
  feature: string;
  children: ReactNode;
}

export default function FeatureGate({ children }: FeatureGateProps) {
  const { loading } = usePlanContext();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32 text-ink-soft">
        <Loader2 size={24} className="animate-spin text-saffron mr-2" />
        <span className="text-sm">Loading…</span>
      </div>
    );
  }

  return <>{children}</>;
}
