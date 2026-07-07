'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3, Building2, Gift, LayoutDashboard, MessageSquare, Package,
  QrCode, FileText, LogOut, Ticket, Flame, Users, UserCog, Menu, X,
  Lock, ArrowRight, CheckCircle2, SlidersHorizontal, ReceiptText,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';
import PlanBanner from '@/components/shared/PlanBanner';
import { BrandLogo } from '@/components/shared';
import { createBranch, getBrandBranches, getCafeProfile, setActiveBranchId, type CafeBranch, type CafeProfile } from '@/lib/services/cafeService';
import { canUseFeature, UPGRADE_TIER, TIER_LABELS } from '@/lib/planFeatures';
import { PLAN_SIDEBAR_CHIP, TIER_INCLUDES, TIER_PRICES, TIER_STYLE } from '@/lib/display';
import { PlanContext } from '@/contexts/PlanContext';

// ─── Upgrade modal ────────────────────────────────────────────────────────────

interface UpgradeModalProps {
  featureLabel: string;
  requiredTier: string;
  currentTier: string;
  onClose: () => void;
}

function UpgradeModal({ featureLabel, requiredTier, currentTier, onClose }: UpgradeModalProps) {
  const tierStyle = TIER_STYLE[requiredTier] ?? TIER_STYLE.business;
  const accentColor = tierStyle.text;
  const btnClass = tierStyle.btn;
  const bgLight = tierStyle.bgLight;
  const features = TIER_INCLUDES[requiredTier] ?? [];
  const price = TIER_PRICES[requiredTier];

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
      <div className="w-full max-w-sm bg-paper rounded-2xl shadow-2xl border border-border overflow-hidden animate-in slide-in-from-bottom-4 duration-200">
        {/* Top accent bar */}
        <div className={`h-1.5 w-full ${tierStyle.bar}`} />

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
              Contact Swad Link support to upgrade.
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
              onClick={() => window.open('mailto:hello@swadlink.com?subject=Plan Upgrade Request', '_blank')}
              className={`flex-1 h-11 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-opacity ${btnClass}`}
            >
              Contact Support <ArrowRight size={14} />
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
      { label: 'Expenses',   icon: ReceiptText,      path: '/owner/expenses',   feature: 'expenses' },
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
      { label: 'Customer View', icon: SlidersHorizontal, path: '/owner/customer-view', feature: 'customer_theme' },
      { label: 'Cafe Profile', icon: Building2, path: '/owner/cafes',  feature: 'menu' },
      { label: 'Staff',        icon: UserCog,   path: '/owner/staff',  feature: 'staff' },
      { label: 'Change Password', icon: Lock, path: '/owner/security' },
    ],
  },
];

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
  const [branches, setBranches] = useState<CafeBranch[]>([]);
  const [activeBranchId, setActiveBranchIdState] = useState<string | null>(null);
  const [branchForm, setBranchForm] = useState({ name: '', address: '', phone: '', email: '' });
  const [branchFormOpen, setBranchFormOpen] = useState(false);
  const [branchSwitcherOpen, setBranchSwitcherOpen] = useState(false);
  const [branchSaving, setBranchSaving] = useState(false);
  const [branchError, setBranchError] = useState<string | null>(null);

  // Fetch plan + cafe name once
  useEffect(() => {
    Promise.all([getCafeProfile(), getBrandBranches()])
      .then(([profile, brand]) => {
        setPlan({
          plan_tier:       profile.plan_tier,
          plan_expires_at: profile.plan_expires_at,
          days_remaining:  profile.days_remaining,
          name:            profile.name,
        });
        setBranches(brand.brand.branches);
        setActiveBranchIdState(brand.active_branch_id);
        if (!brand.active_branch_id && brand.brand.branches[0]) {
          setActiveBranchId(brand.brand.branches[0].id);
          setActiveBranchIdState(brand.brand.branches[0].id);
        }
      })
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
    branchId:     activeBranchId,
  }), [plan, planLoading, activeBranchId]);

  const planTier = plan?.plan_tier ?? 'trial';
  const chipStyle = PLAN_SIDEBAR_CHIP[planTier] ?? PLAN_SIDEBAR_CHIP.trial;

  const handleLogout = () => {
    const role = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    logout();
    router.push(logoutRouteForRole(role, cafeLoginToken));
  };

  const handleNavClick = (path: string, feature: string | undefined, label: string) => {
    if (feature && !canUseFeature(planTier, feature)) {
      const needsTier = UPGRADE_TIER[feature] ?? 'growth';
      setUpgradeModal({ label, tier: needsTier });
      setMobileOpen(false);
      return;
    }
    router.push(path);
    setMobileOpen(false);
  };

  const avatarLetter = user?.name ? user.name.charAt(0).toUpperCase() : 'O';
  const activeBranch = branches.find((branch) => branch.id === activeBranchId) ?? branches[0] ?? null;

  const handleBranchChange = (branchId: string) => {
    setActiveBranchId(branchId);
    setActiveBranchIdState(branchId);
    router.refresh();
  };

  const handleBranchCreate = async () => {
    const name = branchForm.name.trim();
    if (!name) {
      setBranchError('Branch name is required.');
      return;
    }
    setBranchSaving(true);
    setBranchError(null);
    try {
      const created = await createBranch({
        name,
        address: branchForm.address.trim() || null,
        phone: branchForm.phone.trim() || null,
      });
      setBranches((current) => [...current, created]);
      setActiveBranchId(created.id);
      setActiveBranchIdState(created.id);
      setBranchForm({ name: '', address: '', phone: '', email: '' });
      setBranchFormOpen(false);
      router.refresh();
    } catch (error) {
      setBranchError(error instanceof Error ? error.message : 'Failed to create branch.');
    } finally {
      setBranchSaving(false);
    }
  };

  // ── Logo ──
  const Logo = () => (
    <div className="flex items-center gap-3">
      <BrandLogo size="sm" showText={false} />
      <div className="flex flex-col leading-none">
        <span className="font-fraunces font-bold text-ink text-[15px] leading-none">
          {plan?.name ?? 'Swad Link'}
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
                const locked   = item.feature ? !canUseFeature(planTier, item.feature) : false;
                const isActive = pathname.startsWith(item.path);
                const reqTier  = item.feature ? UPGRADE_TIER[item.feature] : undefined;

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
        <div className="p-3 border border-border rounded-xl bg-paper-dark/30 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Branches</p>
            <button onClick={() => setBranchFormOpen((open) => !open)} className="text-[10px] font-bold text-saffron">{branchFormOpen ? 'Close' : 'Add'}</button>
          </div>
          {branches.length > 0 ? (
            <div className="space-y-1">
              {branches.map((branch) => (
                <button key={branch.id} onClick={() => handleBranchChange(branch.id)} className={`w-full text-left px-3 py-2 rounded-xl text-sm ${activeBranchId === branch.id ? 'bg-saffron/10 text-saffron font-semibold' : 'text-ink-soft hover:bg-paper-dark'}`}>
                  {branch.name}
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-paper p-3 text-xs text-ink-soft">No branches yet. Create the first branch below.</div>
          )}
          {branchFormOpen && (
            <div className="rounded-xl border border-border bg-paper p-3 space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Branch Name</label>
                <input value={branchForm.name} onChange={(e) => setBranchForm((current) => ({ ...current, name: e.target.value }))} placeholder="Branch 1" className="w-full h-10 px-3 rounded-lg border border-border focus:border-saffron outline-none text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Address</label>
                <input value={branchForm.address} onChange={(e) => setBranchForm((current) => ({ ...current, address: e.target.value }))} placeholder="Putalisadak, Kathmandu" className="w-full h-10 px-3 rounded-lg border border-border focus:border-saffron outline-none text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Phone</label>
                <input value={branchForm.phone} onChange={(e) => setBranchForm((current) => ({ ...current, phone: e.target.value }))} placeholder="9800000000" className="w-full h-10 px-3 rounded-lg border border-border focus:border-saffron outline-none text-sm" />
              </div>
              {branchError && <p className="text-xs text-crimson font-medium">{branchError}</p>}
              <div className="flex gap-2">
                <button onClick={() => { setBranchFormOpen(false); setBranchError(null); }} className="flex-1 h-10 rounded-lg border border-border text-sm font-semibold text-ink-soft hover:bg-paper-dark transition-colors">Cancel</button>
                <button onClick={handleBranchCreate} disabled={branchSaving} className="flex-1 h-10 rounded-lg bg-saffron text-white text-sm font-semibold hover:bg-saffron/90 transition-colors disabled:opacity-60">{branchSaving ? 'Creating…' : 'Create Branch'}</button>
              </div>
            </div>
          )}
        </div>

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
          <div className="md:hidden h-14 border-b border-border bg-paper flex items-center justify-between px-4 shrink-0 sticky top-0 z-30 gap-2">
            <div className="flex items-center gap-3 min-w-0 flex-1">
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
              onClick={() => setBranchSwitcherOpen(true)}
              className="h-9 shrink-0 rounded-xl border border-border px-3 text-xs font-semibold text-ink hover:bg-paper-dark"
            >
              Branches
            </button>
            <button
              onClick={handleLogout}
              className="p-2 text-crimson hover:bg-crimson-light rounded-xl"
              aria-label="Logout"
            >
              <LogOut size={18} />
            </button>
          </div>

          <div className="sticky top-14 md:top-0 z-20 border-b border-border bg-paper/95 backdrop-blur">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Branch</p>
                <p className="truncate text-sm font-semibold text-ink">{activeBranch?.name ?? 'No branch selected'}</p>
              </div>
              <div className="flex items-center gap-2">
                {user?.role !== 'BRANCH_ADMIN' && (
                  <button
                    type="button"
                    onClick={() => router.push('/owner/summary')}
                    className="hidden sm:inline-flex h-10 items-center rounded-xl border border-border px-3 text-sm font-semibold text-ink hover:bg-paper-dark transition-colors"
                  >
                    Overall Summary
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBranchSwitcherOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-saffron px-3 text-sm font-semibold text-white hover:bg-saffron-dark transition-colors"
                >
                  Switch Branch
                </button>
              </div>
            </div>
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

        {branchSwitcherOpen && (
          <div className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-4" onClick={() => setBranchSwitcherOpen(false)}>
            <div className="w-full max-w-lg bg-paper rounded-2xl shadow-2xl border border-border overflow-hidden" onClick={(event) => event.stopPropagation()}>
              <div className="flex items-start justify-between gap-4 border-b border-border p-5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Switch Branch</p>
                  <h2 className="mt-1 font-fraunces text-xl font-bold text-ink">{plan?.name ?? 'Swad Link'}</h2>
                  <p className="mt-1 text-sm text-ink-soft">Choose a branch, create a new one, or jump to the overall summary.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setBranchSwitcherOpen(false)}
                  className="rounded-xl border border-border p-2 text-ink-soft hover:bg-paper-dark"
                  aria-label="Close branch switcher"
                >
                  <X size={18} />
                </button>
              </div>

              {user?.role !== 'BRANCH_ADMIN' && (
                <div className="flex items-center gap-2 border-b border-border p-4">
                  <button
                    type="button"
                    onClick={() => {
                      setBranchSwitcherOpen(false);
                      router.push('/owner/summary');
                    }}
                    className="flex-1 h-11 rounded-xl bg-forest text-white text-sm font-semibold hover:bg-forest-dark transition-colors"
                  >
                    Overall Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => setBranchFormOpen((open) => !open)}
                    className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-ink hover:bg-paper-dark transition-colors"
                  >
                    {branchFormOpen ? 'Hide Form' : 'Add Branch'}
                  </button>
                </div>
              )}

              <div className="max-h-[60vh] overflow-auto p-4 space-y-3">
                {branches.length > 0 ? (
                  <div className="space-y-2">
                    {branches.map((branch) => (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => {
                          handleBranchChange(branch.id);
                          setBranchSwitcherOpen(false);
                        }}
                        className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${activeBranchId === branch.id ? 'border-saffron bg-saffron/10' : 'border-border hover:bg-paper-dark'}`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">{branch.name}</p>
                            <p className="truncate text-xs text-ink-soft">{branch.address || 'No address set'}</p>
                          </div>
                          {activeBranchId === branch.id && <span className="shrink-0 rounded-full bg-saffron-light px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-saffron">Active</span>}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border bg-paper p-4 text-sm text-ink-soft">No branches yet. Create the first one below.</div>
                )}

                {user?.role !== 'BRANCH_ADMIN' && branchFormOpen && (
                  <div className="rounded-2xl border border-border bg-paper p-4 space-y-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Branch Name</label>
                      <input value={branchForm.name} onChange={(e) => setBranchForm((current) => ({ ...current, name: e.target.value }))} placeholder="Branch 1" className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Address</label>
                      <input value={branchForm.address} onChange={(e) => setBranchForm((current) => ({ ...current, address: e.target.value }))} placeholder="Putalisadak, Kathmandu" className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Phone</label>
                      <input value={branchForm.phone} onChange={(e) => setBranchForm((current) => ({ ...current, phone: e.target.value }))} placeholder="9800000000" className="w-full h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none text-sm" />
                    </div>
                    {branchError && <p className="text-xs text-crimson font-medium">{branchError}</p>}
                    <div className="flex gap-2">
                      <button onClick={() => { setBranchFormOpen(false); setBranchError(null); }} className="flex-1 h-11 rounded-xl border border-border text-sm font-semibold text-ink-soft hover:bg-paper-dark transition-colors">Cancel</button>
                      <button onClick={handleBranchCreate} disabled={branchSaving} className="flex-1 h-11 rounded-xl bg-saffron text-white text-sm font-semibold hover:bg-saffron/90 transition-colors disabled:opacity-60">{branchSaving ? 'Creating…' : 'Create Branch'}</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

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

