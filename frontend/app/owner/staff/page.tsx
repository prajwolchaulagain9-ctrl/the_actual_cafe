'use client';

import StaffManagement from '@/components/StaffManagement';
import FeatureGate from '@/components/shared/FeatureGate';

export default function OwnerStaffPage() {
  return (
    <FeatureGate feature="staff">
      <StaffManagement />
    </FeatureGate>
  );
}
