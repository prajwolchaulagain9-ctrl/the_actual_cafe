'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3, Building2, Gift, LayoutDashboard, MessageSquare, Package,
  QrCode, FileText, LogOut, Ticket, Flame, Users, UserCog, Menu, X,
  Lock, ArrowRight, CheckCircle2, Coffee,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';
import PlanBanner from '@/components/shared/PlanBanner';
import { getCafeProfile, type CafeProfile } from '@/lib/services/cafeService';
import { canUseFeature, UPGRADE_TIER, TIER_LABELS } from '@/lib/planFeatures';
import { PlanContext } from '@/contexts/PlanContext';

// ─── Upgrade modal constants ──────────────────────────────────────────────────

const TIER_FEATURE_LIST: Record<string, string[]> = {
  starter:  ['Menu management', 'QR code generation', 'Basic dashboard'],
  growth:   ['Everything in Starter', 'Table & QR ordering', 'Kitchen display', 'POS & Cashier', 'Staff management', 'Customer tracking', 'Reviews'],
  business: ['Everything in Growth', 'Inventory management', 'Loyalty programs', 'Streak rewards', 'Coupons & discounts', 'Advanced reports'],
};

const TIER_PRICES: Record<string, string> = {
  starter:  'Rs. 999/mo',
  growth:   'Rs. 2,499/mo',
  business: 'Rs. 4,999/mo',
};

const TIER_ACCENT: Record<string, string> = {
  starter:  'text-blue-600',
  growth:   'text-forest',
  business: 'text-saffron',
};

const TIER_BTN: Record<string, string> = {
  starter:  'bg-blue-600 hover:bg-blue-700',
  growth:   'bg-forest hover:bg-forest-dark',
  business: 'bg-saffron hover:bg-saffron-dark',
};

const TIER_BG_LIGHT: Record<string, string> = {
  starter:  'bg-blue-50',
  growth:   'bg-forest/10',
  business: 'bg-saffron/10',
};

// ─── Upgrade modal ────────────────────────────────────────────────────────────

interface UpgradeModalProps {
  featureLabel: string;
  requiredTier: string;
  currentTier: string;
  onClose: () => void;
}

function UpgradeModal({ featureLabel, requiredTier, currentTier, onClose }: UpgradeModalProps) {
  const accentColor = TIER_ACCENT[requiredTier] ?? 'text-saffron';
  const btnClass   = TIER_BTN[requiredTier] ?? 'bg-saffron hover:bg-saffron-dark';
  const bgLight    = TIER_BG_LIGHT[requiredTier] ?? 'bg-saffron/10';
  const features   = TIER_FEATURE_LIST[requiredTier] ?? [];
  const price      = TIER_PRICES[requiredTier];

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
      <div className="w-full max-w-sm bg-paper rounded-2xl shadow-2xl border border-border overflow-hidden animate-in slide-in-from-bottom-4 duration-200">
        {/* Top accent bar */}
        <div className={`h-1.5 w-full ${btnClass.split(' ')[0]}`} />

        <div className="p-6">
          {/* Icon + title */}
          <div className="flex items-start gap-4 mb-5">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${bgLight}`}>
              <Lock size={20} className={accentColor} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-ink-soft/60 mb-0.5">Feature Locked</p>
              <h2 className="font-fraunces text-lg font-bold text-ink leading-tight">{featureLabel}</h2>
              <p className="text-sm text-ink-soft mt-1">
                Requires <span className={`font-bold ${accentColor}`}>{TIER_LABELS[requiredTier]}</span> plan
                {price && <span className="text-ink-soft/70"> · {price}</span>}
              </p>
            </div>
          </div>

          {/* What's included */}
          <div className={`rounded-xl ${bgLight} p-4 mb-5`}>
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-2">
              {TIER_LABELS[requiredTier]} includes
            </p>
            <div className="space-y-1.5">
              {features.map((f) => (
                <div key={f} className="flex items-center gap-2">
                  <CheckCircle2 size={13} className={`${accentColor} shrink-0`} />
                  <span className="text-sm text-ink">{f}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Current plan note */}
          <div className="mb-5 px-3 py-2.5 rounded-xl bg-paper-dark border border-border">
            <p className="text-xs text-ink-soft text-center">
              You&apos;re on the <strong className="text-ink capitalize">{TIER_LABELS[currentTier] ?? currentTier}</strong> plan.
              Contact your platform admin to upgrade.
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 h-11 rounded-xl border border-border text-sm font-semibold text-ink hover:bg-paper-dark transition-colors"
            >
              Maybe later
            </button>
            <button
              onClick={() => window.open('mailto:admin@swadsync.com?subject=Plan Upgrade Request', '_blank')}
              className={`flex-1 h-11 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-opacity ${btnClass}`}
            >
              Contact Admin <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Nav config ───────────────────────────────────────────────────────────────

const navSections = [
  {
    label: 'Operations',
    items: [
      { label: 'Dashboard',  icon: LayoutDashboard, path: '/owner/dashboard',  feature: 'analytics_basic' },
      { label: 'Analytics',  icon: BarChart3,        path: '/owner/analytics',  feature: 'reports' },
      { label: 'Menu',       icon: FileText,         path: '/owner/menu',       feature: 'menu' },
      { label: 'Tables & QR',icon: QrCode,           path: '/owner/tables',     feature: 'tables' },
      { label: 'Inventory',  icon: Package,          path: '/owner/inventory',  feature: 'inventory' },
    ],
  },
  {
    label: 'Guests',
    items: [
      { label: 'Customers',  icon: Users,         path: '/owner/customers', feature: 'customers' },
      { label: 'Reviews',    icon: MessageSquare, path: '/owner/reviews',   feature: 'reviews' },
      { label: 'Loyalty',    icon: Gift,          path: '/owner/loyalty',   feature: 'loyalty' },
      { label: 'Streaks',    icon: Flame,         path: '/owner/streaks',   feature: 'streaks' },
      { label: 'Coupons',    icon: Ticket,        path: '/owner/coupons',   feature: 'coupons' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Cafe Profile', icon: Building2, path: '/owner/cafes',  feature: 'menu' },
      { label: 'Staff',        icon: UserCog,   path: '/owner/staff',  feature: 'staff' },
    ],
  },
];

// ─── Plan tier chip config ────────────────────────────────────────────────────

const PLAN_CHIP: Record<string, { bg: string; text: string; dot: string }> = {
  trial:    { bg: 'bg-paper-dark border border-border', text: 'text-ink-soft', dot: 'bg-ink-soft/40' },
  starter:  { bg: 'bg-blue-50 border border-blue-200',  text: 'text-blue-700', dot: 'bg-blue-500' },
  growth:   { bg: 'bg-forest/10 border border-forest/20', text: 'text-forest-dark', dot: 'bg-forest' },
  business: { bg: 'bg-saffron/10 border border-saffron/20', text: 'text-saffron',  dot: 'bg-saffron' },
};

// ─── Layout ───────────────────────────────────────────────────────────────────

type PlanState = Pick<CafeProfile, 'plan_tier' | 'plan_expires_at' | 'days_remaining'> & { name?: string };

export default function OwnerLayout({ children }: { children: ReactNode }) {
  const pathname   = usePathname();
  const router     = useRouter();
  const { user, logout } = useAuthStore();

  const [mobileOpen,   setMobileOpen]   = useState(false);
  const [plan,         setPlan]         = useState<PlanState | null>(null);
  const [planLoading,  setPlanLoading]  = useState(true);
  const [upgradeModal, setUpgradeModal] = useState<{ label: string; tier: string } | null>(null);

  // Fetch plan + cafe name once
  useEffect(() => {
    getCafeProfile()
      .then((profile) =>
        setPlan({
          plan_tier:       profile.plan_tier,
          plan_expires_at: profile.plan_expires_at,
          days_remaining:  profile.days_remaining,
          name:            profile.name,
        })
      )
      .catch(() => {/* keep null */})
      .finally(() => setPlanLoading(false));
  }, []);

  // PlanContext value provided to all children
  const planContextValue = useMemo(() => ({
    tier:         plan?.plan_tier ?? 'trial',
    daysRemaining:plan?.days_remaining ?? null,
    expiresAt:    plan?.plan_expires_at ?? null,
    cafeName:     plan?.name ?? null,
    loading:      planLoading,
  }), [plan, planLoading]);

  const planTier = plan?.plan_tier ?? 'trial';
  const chipStyle = PLAN_CHIP[planTier] ?? PLAN_CHIP.trial;

  const handleLogout = () => {
    const role = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    logout();
    router.push(logoutRouteForRole(role, cafeLoginToken));
  };

  const handleNavClick = (path: string, feature: string, label: string) => {
    if (!canUseFeature(planTier, feature)) {
      const needsTier = UPGRADE_TIER[feature] ?? 'growth';
      setUpgradeModal({ label, tier: needsTier });
      setMobileOpen(false);
      return;
    }
    router.push(path);
    setMobileOpen(false);
  };

  const avatarLetter = user?.name ? user.name.charAt(0).toUpperCase() : 'O';

  // ── Logo ──
  const Logo = () => (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 bg-saffron rounded-xl flex items-center justify-center shrink-0 shadow-sm">
        <Coffee size={17} className="text-white" />
      </div>
      <div className="flex flex-col leading-none">
        <span className="font-fraunces font-bold text-ink text-[15px] leading-none">
          {plan?.name ?? 'SwadSync'}
        </span>
        <span className="text-[10px] text-saffron font-bold uppercase tracking-widest leading-none mt-1">
          Owner Portal
        </span>
      </div>
    </div>
  );

  // ── Nav links ──
  const NavLinks = () => (
    <>
      <nav className="flex-1 py-3 px-3 flex flex-col gap-5 overflow-auto">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-ink-soft/40 px-3 mb-1.5">
              {section.label}
            </p>
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const locked   = !canUseFeature(planTier, item.feature);
                const isActive = pathname.startsWith(item.path);
                const reqTier  = UPGRADE_TIER[item.feature];

                return (
                  <button
                    key={item.label}
                    onClick={() => handleNavClick(item.path, item.feature, item.label)}
                    className={`relative flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all duration-150 text-sm w-full text-left group ${
                      isActive
                        ? 'bg-saffron/10 text-saffron font-semibold'
                        : locked
                          ? 'text-ink-soft/40 hover:text-ink-soft/70 hover:bg-paper-dark/60'
                          : 'text-ink-soft hover:bg-paper-dark hover:text-ink font-medium'
                    }`}
                  >
                    {/* Left indicator bar for active */}
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-saffron rounded-r-full" />
                    )}

                    <item.icon size={15} className="shrink-0" />
                    <span className="flex-1 leading-none">{item.label}</span>

                    {/* Lock badge for locked items */}
                    {locked && !isActive && reqTier && (
                      <span className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0 ${
                        reqTier === 'business'
                          ? 'bg-saffron/10 text-saffron/70'
                          : 'bg-forest/10 text-forest/70'
                      }`}>
                        <Lock size={7} />
                        {TIER_LABELS[reqTier]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-border shrink-0 flex flex-col gap-2">
        {/* Plan chip */}
        {!planLoading && (
          <div className={`px-3 py-2.5 rounded-xl ${chipStyle.bg} flex items-center gap-2.5`}>
            <span className={`w-2 h-2 rounded-full shrink-0 ${chipStyle.dot}`} />
            <div className="min-w-0 flex-1">
              <p className={`text-[11px] font-bold uppercase tracking-wide leading-none ${chipStyle.text}`}>
                {TIER_LABELS[planTier] ?? planTier} Plan
              </p>
              <p className="text-[11px] text-ink-soft mt-0.5 leading-none">
                {(plan?.days_remaining ?? 0) <= 0
                  ? 'Plan expired'
                  : `${plan?.days_remaining}d remaining`}
              </p>
            </div>
          </div>
        )}

        {/* User */}
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-paper-dark">
          <div className="w-7 h-7 bg-saffron rounded-full flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-bold">{avatarLetter}</span>
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-ink text-xs font-semibold truncate leading-none">{user?.name ?? 'Owner'}</span>
            <span className="text-[10px] text-ink-soft capitalize leading-none mt-0.5">{user?.role ?? 'owner'}</span>
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-crimson hover:bg-crimson-light w-full text-sm font-semibold transition-colors"
        >
          <LogOut size={15} className="shrink-0" /> Sign out
        </button>
      </div>
    </>
  );

  return (
    <PlanContext.Provider value={planContextValue}>
      <div className="min-h-screen w-full bg-paper flex font-jakarta">

        {/* ── Desktop sidebar ── */}
        <aside className="w-60 bg-paper border-r border-border hidden md:flex flex-col shrink-0 h-screen sticky top-0 z-40">
          <div className="flex items-center px-4 py-4 border-b border-border shrink-0">
            <Logo />
          </div>
          <NavLinks />
        </aside>

        {/* ── Mobile overlay ── */}
        {mobileOpen && (
          <div
            className="md:hidden fixed inset-0 bg-overlay z-50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* ── Mobile drawer ── */}
        <div className={`md:hidden fixed top-0 left-0 h-full w-64 bg-paper z-[60] flex flex-col shadow-2xl transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="flex items-center justify-between px-4 py-4 border-b border-border shrink-0">
            <Logo />
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 text-ink-soft hover:text-ink rounded-xl hover:bg-paper-dark"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          </div>
          <NavLinks />
        </div>

        {/* ── Main content ── */}
        <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
          {/* Mobile topbar */}
          <div className="md:hidden h-14 border-b border-border bg-paper flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="p-2 -ml-1 text-ink rounded-xl hover:bg-paper-dark"
                aria-label="Open navigation"
              >
                <Menu size={20} />
              </button>
              <Logo />
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-crimson hover:bg-crimson-light rounded-xl"
              aria-label="Logout"
            >
              <LogOut size={18} />
            </button>
          </div>

          {/* Plan expiry banner */}
          {plan && (
            <PlanBanner
              daysRemaining={plan.days_remaining}
              tier={plan.plan_tier}
              expiresAt={plan.plan_expires_at}
            />
          )}

          {children}
        </main>

        {/* ── Upgrade modal ── */}
        {upgradeModal && (
          <UpgradeModal
            featureLabel={upgradeModal.label}
            requiredTier={upgradeModal.tier}
            currentTier={planTier}
            onClose={() => setUpgradeModal(null)}
          />
        )}
      </div>
    </PlanContext.Provider>
  );
}
