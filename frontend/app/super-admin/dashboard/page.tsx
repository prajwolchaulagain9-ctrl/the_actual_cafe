'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  DollarSign,
  Loader2,
  Package,
  Shield,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PriceTag } from '@/components/shared';
import { getPlatformSummary, type PlatformSummary } from '@/lib/services/reportService';

function money(v: number | string) {
  return Number(v || 0);
}

interface KpiCard {
  label: string;
  value: React.ReactNode;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  borderColor: string;
  sub?: string;
}

export default function SuperAdminDashboard() {
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPlatformSummary()
      .then(setSummary)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const kpiCards: KpiCard[] = [
    {
      label: 'Total Revenue',
      value: (
        <PriceTag
          amount={money(summary?.total_revenue || 0)}
          className="text-2xl font-bold text-ink"
        />
      ),
      icon: DollarSign,
      iconBg: 'bg-saffron-light',
      iconColor: 'text-saffron',
      borderColor: 'border-l-saffron',
      sub: 'Across all cafes',
    },
    {
      label: 'Paid Revenue',
      value: (
        <PriceTag
          amount={money(summary?.paid_revenue || 0)}
          className="text-2xl font-bold text-ink"
        />
      ),
      icon: TrendingUp,
      iconBg: 'bg-forest/10',
      iconColor: 'text-forest',
      borderColor: 'border-l-forest',
      sub: 'Settled payments',
    },
    {
      label: 'Total Orders',
      value: (
        <span className="text-2xl font-bold text-ink">
          {(summary?.total_orders || 0).toLocaleString()}
        </span>
      ),
      icon: Package,
      iconBg: 'bg-turmeric/10',
      iconColor: 'text-turmeric',
      borderColor: 'border-l-turmeric',
      sub: 'Platform-wide',
    },
    {
      label: 'Customers',
      value: (
        <span className="text-2xl font-bold text-ink">
          {(summary?.customers || 0).toLocaleString()}
        </span>
      ),
      icon: Users,
      iconBg: 'bg-saffron-light',
      iconColor: 'text-saffron',
      borderColor: 'border-l-saffron',
      sub: 'Unique guests',
    },
    {
      label: 'Reviews',
      value: (
        <span className="text-2xl font-bold text-ink">
          {(summary?.reviews || 0).toLocaleString()}
        </span>
      ),
      icon: Star,
      iconBg: 'bg-crimson/10',
      iconColor: 'text-crimson',
      borderColor: 'border-l-crimson',
      sub: 'Total submitted',
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <div className="flex items-center gap-3 text-ink-soft">
          <Loader2 size={22} className="animate-spin text-saffron" />
          <span className="text-sm font-medium font-jakarta">Loading platform data…</span>
        </div>
      </div>
    );
  }

  const avgOrderValue = money(summary?.avg_order_value || 0);

  return (
    <div className="min-h-screen bg-paper">
      {/* Page Header */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center">
            <Shield size={18} className="text-saffron" />
          </div>
          <div>
            <h1 className="font-fraunces text-2xl font-bold text-ink leading-tight">
              Platform Overview
            </h1>
            <p className="text-ink-soft text-sm mt-0.5 font-jakarta">
              Monitor all cafes on SwadSync
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 md:px-8 py-7 space-y-8 max-w-7xl">
        {/* Section label */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">
            Platform Metrics
          </p>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {kpiCards.map((card) => (
              <div
                key={card.label}
                className={`bg-paper rounded-2xl border border-border border-l-4 ${card.borderColor} shadow-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div
                    className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center`}
                  >
                    <card.icon size={18} className={card.iconColor} />
                  </div>
                </div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-1">
                  {card.label}
                </p>
                <div className="font-jakarta">{card.value}</div>
                {card.sub && (
                  <p className="text-[11px] text-ink-soft/70 mt-1 font-jakarta">{card.sub}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Secondary stat: Avg Order Value */}
        {avgOrderValue > 0 && (
          <div className="bg-paper rounded-2xl border border-border shadow-card p-5 flex items-center gap-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated">
            <div className="w-12 h-12 rounded-xl bg-forest/10 flex items-center justify-center shrink-0">
              <TrendingUp size={20} className="text-forest" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta">
                Avg Order Value
              </p>
              <PriceTag
                amount={avgOrderValue}
                className="text-xl font-bold text-ink font-jakarta"
              />
              <p className="text-xs text-ink-soft mt-0.5 font-jakarta">
                Per order across the platform
              </p>
            </div>
          </div>
        )}

        {/* Cafe Management Info */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 font-jakarta mb-4">
            Cafe Management
          </p>
          <div className="bg-paper rounded-2xl border border-border border-l-4 border-l-forest shadow-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl bg-forest/10 flex items-center justify-center">
                <Building2 size={17} className="text-forest" />
              </div>
              <div>
                <h2 className="font-fraunces font-bold text-ink text-base">Registered Cafes</h2>
                <p className="text-[11px] text-ink-soft font-jakarta">
                  Multi-tenant cafe management
                </p>
              </div>
            </div>

            <p className="text-sm text-ink-soft font-jakarta leading-relaxed mb-4">
              Each registered cafe operates independently within SwadSync. Cafe owners manage their
              own menus, staff, orders, and reports through their dedicated portal. Visit the{' '}
              <strong className="text-ink font-semibold">Cafes</strong> panel to view per-cafe
              analytics and manage registrations.
            </p>

            <div className="p-4 bg-saffron-light rounded-xl border border-saffron/20">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-lg bg-saffron/15 flex items-center justify-center shrink-0 mt-0.5">
                  <Shield size={12} className="text-saffron" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-ink font-jakarta mb-0.5">Admin tip</p>
                  <p className="text-xs text-ink-soft/80 font-jakarta leading-relaxed">
                    To onboard a new cafe: create a user with the{' '}
                    <code className="bg-white/70 px-1.5 py-0.5 rounded-md text-saffron font-medium">
                      cafe_owner
                    </code>{' '}
                    role in Staff management, then link them to a cafe from the Cafes panel.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
