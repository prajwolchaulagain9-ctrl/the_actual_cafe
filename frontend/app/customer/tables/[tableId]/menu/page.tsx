import { Suspense } from 'react';
import CustomerMenuExperience from '@/components/customer/CustomerMenuExperience';

export default function CustomerTableMenuPage({ params }: { params: { tableId: string } }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-paper" />}>
      <CustomerMenuExperience tableId={params.tableId} />
    </Suspense>
  );
}
