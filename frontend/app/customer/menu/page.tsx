import { Suspense } from 'react';
import CustomerMenuExperience from '@/components/customer/CustomerMenuExperience';

export default function CustomerMenuPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-paper" />}>
      <CustomerMenuExperience />
    </Suspense>
  );
}
