'use client';

import { ReactNode } from 'react';
import {
  ArrowRight, BarChart3, CheckCircle2, Flame, Gift,
  Loader2, Lock, MessageSquare, Package, QrCode, Ticket,
  UserCog, Users,
} from 'lucide-react';
import { canUseFeature, UPGRADE_TIER, TIER_LABELS } from '@/lib/planFeatures';
import { usePlanContext } from '@/contexts/PlanContext';

// ─── Feature metadata ────────────────────────────────────────────────────────

interface FeatureMeta {
  icon: React.ElementType;
  title: string;
  description: string;
  accentColor: string;
  accentBg: string;
  accentBorder: string;
}

const FEATURE_META: Record<string, FeatureMeta> = {
  tables: {
    icon: QrCode,
    title: 'Tables & QR Ordering',
    description: 'Manage cafe tables and generate scannable QR codes for contactless ordering.',
    accentColor: 'text-blue-600',
    accentBg: 'bg-blue-50',
    accentBorder: 'border-blue-200',
  },
  reviews: {
    icon: MessageSquare,
    title: 'Customer Reviews',
    description: 'Read, moderate, and reply to customer feedback — build trust with every response.',
    accentColor: 'text-purple-600',
    accentBg: 'bg-purple-50',
    accentBorder: 'border-purple-200',
  },
  staff: {
    icon: UserCog,
    title: 'Staff Management',
    description: 'Add staff accounts, assign waiter and cashier roles, and track performance.',
    accentColor: 'text-forest',
    accentBg: 'bg-forest/10',
    accentBorder: 'border-forest/20',
  },
  customers: {
    icon: Users,
    title: 'Customer Management',
    description: 'Track your full customer base, visit counts, lifetime spend, and Khata balances.',
    accentColor: 'text-saffron',
    accentBg: 'bg-saffron/10',
    accentBorder: 'border-saffron/20',
  },
  inventory: {
    icon: Package,
    title: 'Inventory Management',
    description: 'Track ingredient stock levels, costs, and get alerts when supplies run low.',
    accentColor: 'text-blue-600',
    accentBg: 'bg-blue-50',
    accentBorder: 'border-blue-200',
  },
  loyalty: {
    icon: Gift,
    title: 'Loyalty Program',
    description: 'Reward repeat customers with points they can redeem for discounts.',
    accentColor: 'text-saffron',
    accentBg: 'bg-saffron/10',
    accentBorder: 'border-saffron/20',
  },
  streaks: {
    icon: Flame,
    title: 'Customer Streaks',
    description: 'Set daily check-in milestones and reward guests for coming back consistently.',
    accentColor: 'text-orange-500',
    accentBg: 'bg-orange-50',
    accentBorder: 'border-orange-200',
  },
  coupons: {
    icon: Ticket,
    title: 'Coupons & Discounts',
    description: 'Create promo codes and discount campaigns customers can apply at checkout.',
    accentColor: 'text-purple-600',
    accentBg: 'bg-purple-50',
    accentBorder: 'border-purple-200',
  },
  reports: {
    icon: BarChart3,
    title: 'Advanced Analytics',
    description: 'Deep-dive reports on revenue, orders, hourly traffic, staff, and customer reviews.',
    accentColor: 'text-forest',
    accentBg: 'bg-forest/10',
    accentBorder: 'border-forest/20',
  },
};

// ─── What each tier includes (shown in the gate card) ───────────────────────

const TIER_INCLUDES: Record<string, string[]> = {
  starter: [
    'Menu management & item photos',
    'QR code generation for tables',
    'Basic daily overview',
  ],
  growth: [
    'Everything in Starter',
    'Table ordering & QR scanning',
    'Kitchen display system',
    'POS & cashier mode',
    'Staff management & roles',
    'Customer tracking & Khata',
    'Customer reviews & moderation',
  ],
  business: [
    'Everything in Growth',
    'Inventory management & alerts',
    'Loyalty points program',
    'Daily streak milestones',
    'Coupons & discount campaigns',
    'Advanced analytics reports',
  ],
};

// ─── Tier accent config ──────────────────────────────────────────────────────

const TIER_STYLE: Record<string, { bar: string; btn: string; text: string }> = {
  starter: { bar: 'bg-blue-600',   btn: 'bg-blue-600 hover:bg-blue-700',   text: 'text-blue-600' },
  growth:  { bar: 'bg-forest',     btn: 'bg-forest hover:bg-forest-dark',  text: 'text-forest' },
  business:{ bar: 'bg-saffron',    btn: 'bg-saffron hover:bg-saffron-dark', text: 'text-saffron' },
};

// ─── Gate page ───────────────────────────────────────────────────────────────

interface GatePageProps {
  feature: string;
  currentTier: string;
}

function GatePage({ feature, currentTier }: GatePageProps) {
  const requiredTier = UPGRADE_TIER[feature] ?? 'growth';
  const meta = FEATURE_META[feature] ?? FEATURE_META['loyalty'];
  const tierStyle = TIER_STYLE[requiredTier] ?? TIER_STYLE.growth;
  const Icon = meta.icon;

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-3.5rem)] md:min-h-screen p-5 bg-paper font-jakarta">
      <div className="w-full max-w-md">

        {/* Card */}
        <div className="bg-paper border border-border rounded-2xl shadow-elevated overflow-hidden">
          {/* Accent top bar */}
          <div className={`h-1.5 w-full ${tierStyle.bar}`} />

          <div className="p-7">
            {/* Feature icon */}
            <div className={`w-16 h-16 rounded-2xl ${meta.accentBg} border ${meta.accentBorder} flex items-center justify-center mx-auto mb-5`}>
              <Icon size={30} className={meta.accentColor} />
            </div>

            {/* Lock badge */}
            <div className="flex justify-center mb-3">
              <span className="inline-flex items-center gap-1.5 bg-paper-dark border border-border rounded-full px-3 py-1">
                <Lock size={11} className="text-ink-soft" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft">
                  {TIER_LABELS[requiredTier] ?? requiredTier} Plan Feature
                </span>
              </span>
            </div>

            {/* Heading */}
            <h2 className="font-fraunces text-2xl font-bold text-ink text-center mb-2">
              {meta.title}
            </h2>
            <p className="text-sm text-ink-soft text-center mb-6 leading-relaxed">
              {meta.description}
            </p>

            {/* What's included */}
            <div className={`rounded-xl ${meta.accentBg} border ${meta.accentBorder} p-4 mb-4`}>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-3">
                {TIER_LABELS[requiredTier]} plan includes
              </p>
              <div className="space-y-2">
                {(TIER_INCLUDES[requiredTier] ?? []).map((item) => (
                  <div key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 size={14} className={`${meta.accentColor} mt-0.5 shrink-0`} />
                    <span className="text-sm text-ink">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Current plan note */}
            <div className="rounded-xl bg-paper-dark border border-border px-4 py-3 mb-5">
              <p className="text-xs text-ink-soft text-center">
                You&apos;re on the{' '}
                <strong className="text-ink">
                  {TIER_LABELS[currentTier] ?? currentTier}
                  {currentTier === 'trial' ? ' (14-day trial)' : ''}
                </strong>{' '}
                plan. Contact your platform admin to upgrade.
              </p>
            </div>

            {/* CTA */}
            <button
              onClick={() =>
                window.open(
                  'mailto:admin@swadsync.com?subject=Plan Upgrade Request&body=Hi, I would like to upgrade my cafe plan.',
                  '_blank'
                )
              }
              className={`w-full h-11 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 transition-opacity ${tierStyle.btn}`}
            >
              Contact Admin to Upgrade <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-ink-soft mt-4">
          Once your admin upgrades the plan, this page unlocks automatically.
        </p>
      </div>
    </div>
  );
}

// ─── FeatureGate ─────────────────────────────────────────────────────────────

interface FeatureGateProps {
  feature: string;
  children: ReactNode;
}

export default function FeatureGate({ feature, children }: FeatureGateProps) {
  const { tier, loading } = usePlanContext();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32 text-ink-soft">
        <Loader2 size={24} className="animate-spin text-saffron mr-2" />
        <span className="text-sm">Loading…</span>
      </div>
    );
  }

  if (!canUseFeature(tier, feature)) {
    return <GatePage feature={feature} currentTier={tier} />;
  }

  return <>{children}</>;
}
