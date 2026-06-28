import { BarChart3 } from 'lucide-react';

export default function SuperAdminAnalyticsPage() {
  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto pb-20 font-jakarta">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-ink font-fraunces">Platform Analytics</h1>
        <p className="mt-1 text-sm text-ink-soft">Deep dive into global platform metrics and trends.</p>
      </div>
      <div className="bg-paper border border-border rounded-2xl p-16 text-center shadow-card">
        <div className="w-14 h-14 rounded-2xl bg-paper-dark flex items-center justify-center mb-4 mx-auto">
          <BarChart3 size={26} className="text-ink-soft" />
        </div>
        <p className="font-semibold text-ink">Analytics dashboard coming soon</p>
        <p className="text-sm text-ink-soft mt-1">This module is currently under construction.</p>
      </div>
    </div>
  );
}
