import { Suspense } from 'react';
import RequestCafeClient from './RequestCafeClient';

export default function RequestCafePage({ searchParams }: { searchParams?: { plan?: string } }) {
  const requestedPlan = (searchParams?.plan ?? '').toLowerCase();
  return (
    <Suspense fallback={null}>
      <RequestCafeClient requestedPlan={requestedPlan} />
    </Suspense>
  );
}
