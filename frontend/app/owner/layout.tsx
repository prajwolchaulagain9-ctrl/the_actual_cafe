'use client';

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3, Building2, Gift, Globe, LayoutDashboard, MessageSquare, Package,
  QrCode, FileText, LogOut, Ticket, Flame, Users, UserCog, Menu, X,
  Lock, ArrowRight, CheckCircle2, SlidersHorizontal, ReceiptText,
  ChevronDown, MapPin, Phone, Plus, GitBranch, Search, Check, Store,
  ClipboardList,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';
import PlanBanner from '@/components/shared/PlanBanner';
import { BrandLogo } from '@/components/shared';
import { createBranch, getBrandBranches, getCafeProfile, setActiveBranchId, type CafeBranch, type CafeProfile } from '@/lib/services/cafeService';
import { canUseFeature, UPGRADE_TIER, TIER_LABELS } from '@/lib/planFeatures';
import { PLAN_SIDEBAR_CHIP, TIER_INCLUDES, TIER_PRICES, TIER_STYLE, apiErrorMessage } from '@/lib/display';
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
      { label: 'Orders',     icon: ClipboardList,   path: '/owner/orders',     feature: 'orders' },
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
      { label: 'Languages',     icon: Globe,             path: '/owner/languages',     feature: 'menu' },
      { label: 'Cafe Profile', icon: Building2, path: '/owner/cafes',  feature: 'menu' },
      { label: 'Staff',        icon: UserCog,   path: '/owner/staff',  feature: 'staff' },
      { label: 'Change Password', icon: Lock, path: '/owner/security' },
    ],
  },
  {
    label: 'Staff Area',
    items: [
      { label: 'Staff Dashboard', icon: Store, path: '/staff/dashboard', feature: 'menu' },
    ],
  },
];

// ─── Branch Switcher Modal ─────────────────────────────────────────────────────

interface BranchSwitcherModalProps {
  branches: CafeBranch[];
  activeBranchId: string | null;
  brandName: string;
  canManage: boolean;
  branchForm: { name: string; address: string; phone: string; email: string };
  setBranchForm: React.Dispatch<React.SetStateAction<{ name: string; address: string; phone: string; email: string }>>;
  branchCount: number;
  maxBranches: number | null;
  branchFormOpen: boolean;
  setBranchFormOpen: React.Dispatch<React.SetStateAction<boolean>>;
  branchSaving: boolean;
  branchError: string | null;
  setBranchError: React.Dispatch<React.SetStateAction<string | null>>;
  branchGpsLoading: boolean;
  branchGpsCoords: { lat: number; lng: number } | null;
  onDetectLocation: () => void;
  onClose: () => void;
  onBranchChange: (id: string) => void;
  onBranchCreate: () => void;
  onSummary: () => void;
}

function BranchSwitcherModal({
  branches, activeBranchId, brandName, canManage,
  branchForm, setBranchForm, branchCount, maxBranches, branchFormOpen, setBranchFormOpen,
  branchSaving, branchError, setBranchError,
  branchGpsLoading, branchGpsCoords, onDetectLocation,
  onClose, onBranchChange, onBranchCreate, onSummary,
}: BranchSwitcherModalProps) {
  const [search, setSearch] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const filtered = branches.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase()) ||
    (b.address ?? '').toLowerCase().includes(search.toLowerCase())
  );

  // Auto-focus search on open
  useEffect(() => { searchRef.current?.focus(); }, []);

  const handleOpenCreateForm = () => {
    setBranchFormOpen(true);
    setBranchError(null);
  };

  const handleCloseCreateForm = () => {
    setBranchFormOpen(false);
    setBranchError(null);
    setBranchForm({ name: '', address: '', phone: '', email: '' });
  };

  function branchInitials(name: string) {
    return name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  }

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-md bg-paper rounded-t-3xl md:rounded-2xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[90vh] md:max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-saffron/10 border border-saffron/20 flex items-center justify-center">
              <GitBranch size={18} className="text-saffron" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/50">Switch Branch</p>
              <h2 className="font-fraunces text-lg font-bold text-ink leading-tight">{brandName}</h2>
              <p className="text-xs text-ink-soft mt-0.5">{branchCount}{maxBranches !== null ? ` / ${maxBranches}` : ''} branches</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl border border-border flex items-center justify-center text-ink-soft hover:bg-paper-dark hover:text-ink transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* ── Search ── */}
        {branches.length > 2 && (
          <div className="px-4 pt-3 pb-0 shrink-0">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft/40" />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search branches…"
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-border bg-paper-dark/40 text-sm outline-none focus:border-saffron/60 placeholder:text-ink-soft/40 transition-colors"
              />
            </div>
          </div>
        )}

        {/* ── Branch list ── */}
        <div className="flex-1 overflow-auto px-4 pt-3 pb-0 space-y-2 min-h-0">
          {filtered.length > 0 ? (
            filtered.map((branch) => {
              const isActive = activeBranchId === branch.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => onBranchChange(branch.id)}
                  className={`w-full rounded-2xl border px-4 py-3 text-left transition-all duration-150 group ${
                    isActive
                      ? 'border-saffron/50 bg-saffron/8 shadow-sm'
                      : 'border-border hover:border-border/80 hover:bg-paper-dark/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Branch avatar */}
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold tracking-wide transition-colors ${
                      isActive ? 'bg-saffron text-white' : 'bg-paper-dark text-ink-soft group-hover:bg-saffron/10 group-hover:text-saffron'
                    }`}>
                      {branchInitials(branch.name)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className={`font-semibold text-sm truncate ${isActive ? 'text-ink' : 'text-ink'}`}>
                        {branch.name}
                      </p>
                      {branch.address ? (
                        <p className="flex items-center gap-1 text-xs text-ink-soft mt-0.5 truncate">
                          <MapPin size={10} className="shrink-0" />
                          {branch.address}
                        </p>
                      ) : (
                        <p className="text-xs text-ink-soft/40 mt-0.5">No address set</p>
                      )}
                    </div>

                    {/* Check indicator */}
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isActive ? 'bg-saffron scale-100 opacity-100' : 'scale-75 opacity-0'
                    }`}>
                      <Check size={11} className="text-white" strokeWidth={3} />
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-paper-dark flex items-center justify-center">
                <GitBranch size={20} className="text-ink-soft/40" />
              </div>
              <p className="text-sm font-medium text-ink-soft">
                {search ? 'No branches match your search' : 'No branches yet'}
              </p>
              {!search && (
                <p className="text-xs text-ink-soft/60">Create your first branch below</p>
              )}
            </div>
          )}
        </div>

        {/* ── Create branch form ── */}
        {canManage && branchFormOpen && (
          <div className="px-4 pt-3 shrink-0">
            <div className="rounded-2xl border border-saffron/30 bg-saffron/5 p-4 space-y-3">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-bold text-saffron flex items-center gap-1.5">
                  <Plus size={12} /> New Branch
                </p>
                <button onClick={handleCloseCreateForm} className="text-ink-soft/50 hover:text-ink transition-colors">
                  <X size={14} />
                </button>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Branch Name *</label>
                  <input
                    value={branchForm.name}
                    onChange={(e) => setBranchForm((c) => ({ ...c, name: e.target.value }))}
                    placeholder="e.g. Thamel Branch"
                    className="w-full h-10 px-3 rounded-xl border border-border bg-paper focus:border-saffron outline-none text-sm transition-colors"
                    autoFocus
                    onKeyDown={(e) => e.key === 'Enter' && onBranchCreate()}
                  />
                </div>

                {/* Location picker */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 flex items-center gap-0.5">
                      <MapPin size={8} className="inline" /> Location
                    </label>
                    <button
                      type="button"
                      onClick={onDetectLocation}
                      disabled={branchGpsLoading}
                      className="text-[10px] font-bold text-saffron flex items-center gap-1 hover:text-saffron/80 transition-colors disabled:opacity-60"
                    >
                      {branchGpsLoading ? (
                        <span className="w-2.5 h-2.5 border border-saffron/40 border-t-saffron rounded-full animate-spin" />
                      ) : (
                        <MapPin size={10} />
                      )}
                      {branchGpsLoading ? 'Detecting…' : 'Use My Location'}
                    </button>
                  </div>
                  <input
                    value={branchForm.address}
                    onChange={(e) => setBranchForm((c) => ({ ...c, address: e.target.value }))}
                    placeholder="Thamel, Kathmandu or GPS auto-fill"
                    className="w-full h-10 px-3 rounded-xl border border-border bg-paper focus:border-saffron outline-none text-sm transition-colors"
                  />
                  {branchGpsCoords && (
                    <a
                      href={`https://www.google.com/maps?q=${branchGpsCoords.lat},${branchGpsCoords.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 flex items-center gap-1 text-[10px] text-saffron hover:underline"
                    >
                      <MapPin size={9} /> View pinned location on Google Maps
                    </a>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">
                    <Phone size={8} className="inline mr-0.5" />Phone
                  </label>
                  <input
                    value={branchForm.phone}
                    onChange={(e) => setBranchForm((c) => ({ ...c, phone: e.target.value }))}
                    placeholder="98XXXXXXXX"
                    className="w-full h-10 px-3 rounded-xl border border-border bg-paper focus:border-saffron outline-none text-sm transition-colors"
                  />
                </div>
              </div>

              {branchError && (
                <p role="alert" className="text-xs text-crimson font-medium flex items-center gap-1">
                  <X size={11} /> {branchError}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleCloseCreateForm}
                  className="flex-1 h-10 rounded-xl border border-border text-sm font-semibold text-ink-soft hover:bg-paper-dark transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={onBranchCreate}
                  disabled={branchSaving || !branchForm.name.trim()}
                  className="flex-1 h-10 rounded-xl bg-saffron text-white text-sm font-bold hover:bg-saffron/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  {branchSaving ? (
                    <span className="flex items-center gap-1.5">
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Creating…
                    </span>
                  ) : (
                    <><Plus size={14} /> Create Branch</>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Footer actions ── */}
        <div className={`px-4 py-4 flex gap-2 shrink-0 ${branchFormOpen ? 'pt-3' : ''}`}>
          {canManage && !branchFormOpen && (
            <div className="flex-1">
              <button
                type="button"
                onClick={handleOpenCreateForm}
                disabled={maxBranches !== null && branchCount >= maxBranches}
                className="w-full h-10 rounded-xl border-2 border-dashed border-border text-sm font-semibold text-ink-soft hover:border-saffron/50 hover:text-saffron hover:bg-saffron/5 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus size={14} /> {maxBranches !== null && branchCount >= maxBranches ? 'Branch limit reached' : 'Add Branch'}
              </button>
              {maxBranches !== null && branchCount >= maxBranches && (
                <p className="mt-2 text-xs text-crimson">
                  You&apos;ve reached your branch limit. Contact your provider to increase your plan.
                </p>
              )}
            </div>
          )}
          {canManage && (
            <button
              type="button"
              onClick={onSummary}
              className="flex-1 h-10 rounded-xl bg-paper-dark border border-border text-sm font-semibold text-ink hover:bg-paper-dark/80 hover:border-saffron/30 transition-all flex items-center justify-center gap-1.5"
            >
              <BarChart3 size={14} className="text-ink-soft" /> Overall Summary
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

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
  const [maxBranches, setMaxBranches] = useState<number | null>(null);
  const [branchForm, setBranchForm] = useState({ name: '', address: '', phone: '', email: '' });
  const [branchFormOpen, setBranchFormOpen] = useState(false);
  const [branchSwitcherOpen, setBranchSwitcherOpen] = useState(false);
  const [branchSaving, setBranchSaving] = useState(false);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [branchGpsLoading, setBranchGpsLoading] = useState(false);
  const [branchGpsCoords, setBranchGpsCoords] = useState<{ lat: number; lng: number } | null>(null);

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
        setMaxBranches(brand.brand.max_branches);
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
      // Build the address: if we have GPS coords, prepend them for precision
      let finalAddress = branchForm.address.trim() || null;
      if (branchGpsCoords && !finalAddress) {
        finalAddress = `${branchGpsCoords.lat.toFixed(6)},${branchGpsCoords.lng.toFixed(6)}`;
      } else if (branchGpsCoords && finalAddress) {
        // Keep human label but store coords too so map link works
        finalAddress = finalAddress;
      }
      const created = await createBranch({
        name,
        address: finalAddress,
        phone: branchForm.phone.trim() || null,
      });
      setBranches((current) => [...current, created]);
      setActiveBranchId(created.id);
      setActiveBranchIdState(created.id);
      setBranchForm({ name: '', address: '', phone: '', email: '' });
      setBranchGpsCoords(null);
      setBranchFormOpen(false);
      router.refresh();
    } catch (error) {
      setBranchError(apiErrorMessage(error, 'Failed to create branch.'));
    } finally {
      setBranchSaving(false);
    }
  };

  const detectBranchLocation = () => {
    if (!navigator.geolocation) {
      setBranchError('Geolocation is not supported by your browser.');
      return;
    }
    setBranchGpsLoading(true);
    setBranchError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));
        setBranchGpsCoords({ lat, lng });
        // Pre-fill address if empty
        if (!branchForm.address.trim()) {
          setBranchForm((c) => ({ ...c, address: `${lat},${lng}` }));
        }
        setBranchGpsLoading(false);
      },
      () => {
        setBranchError('Could not get location. Please allow location access or type the address manually.');
        setBranchGpsLoading(false);
      },
      { timeout: 8000 }
    );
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
        {/* ── Active branch compact pill ── */}
        <button
          onClick={() => setBranchSwitcherOpen(true)}
          className="group flex items-center gap-2.5 w-full rounded-xl border border-border bg-paper-dark/50 px-3 py-2.5 hover:bg-paper-dark hover:border-saffron/40 transition-all duration-200"
        >
          <div className="w-6 h-6 rounded-lg bg-saffron/15 flex items-center justify-center shrink-0">
            <GitBranch size={12} className="text-saffron" />
          </div>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-[9px] font-bold uppercase tracking-widest text-ink-soft/50 leading-none">Active Branch</p>
            <p className="text-xs font-semibold text-ink truncate mt-0.5 leading-none">
              {activeBranch?.name ?? 'Select branch'}
            </p>
          </div>
          <ChevronDown size={13} className="text-ink-soft/50 shrink-0 group-hover:text-saffron transition-colors" />
        </button>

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
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              {/* Active branch indicator */}
              <button
                type="button"
                onClick={() => setBranchSwitcherOpen(true)}
                className="group flex items-center gap-2.5 min-w-0 flex-1 rounded-xl hover:bg-paper-dark transition-colors px-2 py-1.5 -ml-2"
              >
                <div className="w-8 h-8 rounded-lg bg-saffron/10 border border-saffron/20 flex items-center justify-center shrink-0">
                  <GitBranch size={14} className="text-saffron" />
                </div>
                <div className="min-w-0 text-left">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-ink-soft/50 leading-none">Active Branch</p>
                  <p className="truncate text-sm font-semibold text-ink group-hover:text-saffron transition-colors leading-none mt-0.5">
                    {activeBranch?.name ?? 'No branch selected'}
                  </p>
                </div>
                <ChevronDown size={14} className="text-ink-soft/40 shrink-0 group-hover:text-saffron transition-colors" />
              </button>

              <div className="flex items-center gap-2 shrink-0">
                {user?.role !== 'BRANCH_ADMIN' && (
                  <button
                    type="button"
                    onClick={() => router.push('/owner/summary')}
                    className="hidden sm:inline-flex h-9 items-center rounded-xl border border-border px-3 text-xs font-semibold text-ink-soft hover:bg-paper-dark hover:text-ink transition-colors gap-1.5"
                  >
                    <BarChart3 size={13} />
                    Summary
                  </button>
                )}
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
          <BranchSwitcherModal
            branches={branches}
            activeBranchId={activeBranchId}
            brandName={plan?.name ?? 'Swad Link'}
            canManage={user?.role !== 'BRANCH_ADMIN'}
            branchForm={branchForm}
            setBranchForm={setBranchForm}
            branchCount={branches.length}
            maxBranches={maxBranches}
            branchFormOpen={branchFormOpen}
            setBranchFormOpen={setBranchFormOpen}
            branchSaving={branchSaving}
            branchError={branchError}
            setBranchError={setBranchError}
            branchGpsLoading={branchGpsLoading}
            branchGpsCoords={branchGpsCoords}
            onDetectLocation={detectBranchLocation}
            onClose={() => setBranchSwitcherOpen(false)}
            onBranchChange={(id) => { handleBranchChange(id); setBranchSwitcherOpen(false); }}
            onBranchCreate={handleBranchCreate}
            onSummary={() => { setBranchSwitcherOpen(false); router.push('/owner/summary'); }}
          />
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

