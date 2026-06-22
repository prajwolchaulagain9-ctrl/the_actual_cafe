'use client';

import { useEffect, useState } from 'react';
import { Building2, DollarSign, Loader2, Package, Star, Users } from 'lucide-react';
import { PriceTag } from '@/components/shared';
import { getPlatformSummary, type PlatformSummary } from '@/lib/services/reportService';

function money(v: number | string) { return Number(v || 0); }

export default function SuperAdminDashboard() {
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPlatformSummary().then(setSummary).catch(console.error).finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: 'Total Revenue', value: <PriceTag amount={money(summary?.total_revenue || 0)} className="text-3xl font-bold text-ink" />, icon: DollarSign, box: 'bg-saffron-light', color: 'text-saffron' },
    { label: 'Total Orders', value: summary?.total_orders || 0, icon: Package, box: 'bg-turmeric-light', color: 'text-turmeric' },
    { label: 'Paid Revenue', value: <PriceTag amount={money(summary?.paid_revenue || 0)} className="text-3xl font-bold text-ink" />, icon: DollarSign, box: 'bg-forest-light', color: 'text-forest' },
    { label: 'Customers', value: summary?.customers || 0, icon: Users, box: 'bg-saffron-light', color: 'text-saffron' },
    { label: 'Reviews', value: summary?.reviews || 0, icon: Star, box: 'bg-crimson-light', color: 'text-crimson' },
  ];

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center text-ink-soft">
      <Loader2 size={24} className="animate-spin mr-2" /> Loading platform data…
    </div>
  );

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto pb-20">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-ink font-fraunces">Platform Overview</h1>
        <p className="mt-2 text-ink-soft">Here&apos;s what&apos;s happening across all registered cafes on SwadSync.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="bg-white border border-border rounded-lg p-5 shadow-card">
            <div className={`w-10 h-10 rounded-lg ${s.box} flex items-center justify-center mb-3`}>
              <s.icon size={20} className={s.color} />
            </div>
            <p className="text-xs text-ink-soft font-semibold">{s.label}</p>
            <div className="mt-1 text-2xl font-bold text-ink">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-border rounded-lg p-6 shadow-card">
        <div className="flex items-center gap-3 mb-4">
          <Building2 size={20} className="text-saffron" />
          <h2 className="font-bold text-ink">Registered Cafes</h2>
        </div>
        <p className="text-sm text-ink-soft">
          Multi-cafe management is active. Each cafe&apos;s owner can manage their own portal independently. You can view per-cafe analytics and manage cafe registrations from <strong>/super-admin/cafes</strong>.
        </p>
        <div className="mt-4 p-4 bg-saffron-light rounded-lg border border-saffron/20 text-sm text-saffron-dark">
          <strong>Pro tip:</strong> To add a new cafe, create a user with the <code className="bg-white px-1 py-0.5 rounded">cafe_owner</code> role in Staff management, then assign them a cafe from the Cafes panel.
        </div>
      </div>
    </div>
  );
}
