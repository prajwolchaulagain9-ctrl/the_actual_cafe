'use client';

import { useEffect, useState } from 'react';
import { ArrowLeftRight, BarChart3, Building2, Loader2, TrendingUp, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getBrandOverview, type DashboardOverview } from '@/lib/services/cafeService';
import { PriceTag } from '@/components/shared';

function StatCard({ label, value, icon: Icon, hint }: { label: string; value: React.ReactNode; icon: React.ComponentType<{ size?: number; className?: string }>; hint: string }) {
  return (
    <div className="rounded-2xl border border-border bg-paper p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">{label}</p>
          <p className="mt-2 font-fraunces text-3xl font-bold text-ink">{value}</p>
        </div>
        <div className="rounded-xl bg-saffron-light p-2 text-saffron"><Icon size={18} /></div>
      </div>
      <p className="mt-3 text-xs text-ink-soft">{hint}</p>
    </div>
  );
}

export default function OwnerSummaryPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const maxRevenue = Math.max(1, ...(summary?.sparkline?.map((entry) => entry.revenue) || [1]));

  useEffect(() => {
    let cancelled = false;
    getBrandOverview()
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 size={24} className="animate-spin text-saffron" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Brand Summary</p>
            <h1 className="mt-1 font-fraunces text-3xl font-bold text-ink">All branches overview</h1>
            <p className="mt-1 text-sm text-ink-soft">Combined numbers for the whole cafe brand, across every branch.</p>
          </div>
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-ink hover:bg-paper-dark transition-colors"
          >
            <ArrowLeftRight size={16} />
            Back
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Today revenue" value={<PriceTag amount={summary?.today_revenue || 0} />} icon={TrendingUp} hint="Total paid revenue across all branches today" />
          <StatCard label="Today orders" value={(summary?.today_orders || 0).toLocaleString()} icon={BarChart3} hint="Completed and billed orders today" />
          <StatCard label="Pending orders" value={(summary?.pending_orders || 0).toLocaleString()} icon={Building2} hint="Open orders across the brand" />
          <StatCard label="Customers" value={(summary?.total_customers || 0).toLocaleString()} icon={Users} hint="Unique customers in the brand" />
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <StatCard label="All-time revenue" value={<PriceTag amount={summary?.total_revenue || 0} />} icon={TrendingUp} hint="Lifetime paid revenue across all branches" />
          <StatCard label="All-time orders" value={(summary?.total_orders || 0).toLocaleString()} icon={BarChart3} hint="Total paid orders across the brand" />
          <StatCard label="Average order" value={<PriceTag amount={summary?.avg_order_value || 0} />} icon={Building2} hint="Average paid order size across the brand" />
        </div>

        <section className="rounded-3xl border border-border bg-paper p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-fraunces text-2xl font-bold text-ink">Last 7 days</h2>
              <p className="text-sm text-ink-soft">Combined branch performance.</p>
            </div>
          </div>
          <div className="space-y-3">
            {summary?.sparkline?.map((point) => (
              <div key={point.date} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-ink">{point.day}</span>
                  <span className="text-ink-soft">{point.orders} orders · <PriceTag amount={point.revenue} /></span>
                </div>
                <div className="h-2 rounded-full bg-paper-dark">
                  <div className="h-2 rounded-full bg-saffron" style={{ width: `${Math.max(8, (point.revenue / maxRevenue) * 100)}%` }} />
                </div>
              </div>
            ))}
            {!summary?.sparkline?.length && (
              <p className="text-sm text-ink-soft">No data yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
