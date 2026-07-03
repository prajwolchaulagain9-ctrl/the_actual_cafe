'use client';

import { createContext, useContext } from 'react';

export interface PlanContextValue {
  tier: string;
  daysRemaining: number | null;
  expiresAt: string | null;
  cafeName: string | null;
  loading: boolean;
}

export const PlanContext = createContext<PlanContextValue>({
  tier: 'trial',
  daysRemaining: null,
  expiresAt: null,
  cafeName: null,
  loading: true,
});

export function usePlanContext(): PlanContextValue {
  return useContext(PlanContext);
}
