import { Suspense } from 'react';
import RequestCafeClient from './RequestCafeClient';

export default function RequestCafePage() {
  return (
    <Suspense fallback={null}>
      <RequestCafeClient requestedPlan="" />
    </Suspense>
  );
}
