'use client';
import { ReactNode, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, Flame, Gift, LayoutDashboard, MessageSquare, LogOut, Menu, Package, QrCode, FileText, Ticket, Users, X, UserCog, Lock, Store } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { logout as logoutRequest } from '@/lib/services/authService';
import { logoutRouteForRole } from '@/lib/routes';
import PlanBanner from '@/components/shared/PlanBanner';
import { BrandLogo } from '@/components/shared';
import { getCafeProfile, type CafeProfile } from '@/lib/services/cafeService';
import { canUseFeature, UPGRADE_TIER, TIER_LABELS } from '@/lib/planFeatures';

const navSections = [
  {
    label: 'Operations',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/admin/dashboard', feature: 'analytics_basic' },
      { label: 'Menu', icon: FileText, path: '/admin/menu', feature: 'menu' },
      { label: 'Tables & QR', icon: QrCode, path: '/admin/tables', feature: 'tables' },
      { label: 'Inventory', icon: Package, path: '/admin/inventory', feature: 'inventory' },
    ],
  },
  {
    label: 'Guests',
    items: [
      { label: 'Customers', icon: Users, path: '/admin/customers', feature: 'customers' },
      { label: 'Reviews', icon: MessageSquare, path: '/admin/reviews', feature: 'reviews' },
      { label: 'Loyalty', icon: Gift, path: '/admin/loyalty', feature: 'loyalty' },
      { label: 'Streaks', icon: Flame, path: '/admin/streaks', feature: 'streaks' },
      { label: 'Coupons', icon: Ticket, path: '/admin/coupons', feature: 'coupons' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Cafe Profile', icon: Building2, path: '/admin/cafes', feature: 'menu' },
      { label: 'Staff', icon: UserCog, path: '/admin/staff', feature: 'staff' },
      { label: 'Change Password', icon: Lock, path: '/admin/security' },
    ],
  },
  {
    label: 'Staff Area',
    items: [
      { label: 'Staff Dashboard', icon: Store, path: '/staff/dashboard', feature: 'menu' },
    ],
  },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [plan, setPlan] = useState<Pick<CafeProfile, 'plan_tier' | 'plan_expires_at' | 'days_remaining'> | null>(null);
  const [upgradeModal, setUpgradeModal] = useState<{ label: string; tier: string } | null>(null);

  useEffect(() => {
    getCafeProfile()
      .then((profile) => setPlan({
        plan_tier: profile.plan_tier,
        plan_expires_at: profile.plan_expires_at,
        days_remaining: profile.days_remaining,
      }))
      .catch(() => setPlan(null));
  }, []);

  const handleNavClick = (path: string) => { router.push(path); setMobileNavOpen(false); };
  const handleLogout = async () => {
    const role = user?.role;
    const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
    try { await logoutRequest(); } catch { /* ignore */ }
    logout();
    router.push(logoutRouteForRole(role, cafeLoginToken));
  };
  const avatarLetter = user?.name ? user.name.charAt(0).toUpperCase() : 'A';

  const Logo = () => (
    <div className="flex items-center gap-3">
      <BrandLogo size="sm" showText={false} />
      <div className="flex flex-col leading-tight">
        <span className="font-fraunces font-bold text-ink text-base leading-none">Swad Link</span>
        <span className="text-[11px] text-forest font-semibold uppercase tracking-widest leading-none mt-0.5">Admin Portal</span>
      </div>
    </div>
  );

  const planTier = plan?.plan_tier ?? 'trial';

  const NavLinks = () => (
    <>
      <nav className="flex-1 py-4 px-3 flex flex-col gap-4 overflow-auto">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 px-3 mb-1.5">{section.label}</p>
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const locked = item.feature ? !canUseFeature(planTier, item.feature) : false;
                if (locked) {
                  const needsTier = item.feature ? UPGRADE_TIER[item.feature] : undefined;
                  return (
                    <button key={item.label} title={`Upgrade to ${TIER_LABELS[needsTier ?? 'growth']} to unlock`}
                      onClick={() => { setUpgradeModal({ label: item.label, tier: needsTier ?? 'growth' }); setMobileNavOpen(false); }}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-ink-soft/50 hover:text-ink-soft hover:bg-paper-dark/70 select-none w-full text-left transition-colors">
                      <item.icon size={16} className="shrink-0" />
                      <span className="flex-1 text-sm font-semibold">{item.label}</span>
                      <span className="text-[9px] font-bold uppercase tracking-wide bg-saffron/15 text-saffron border border-saffron/25 px-1.5 py-0.5 rounded shrink-0">
                        {TIER_LABELS[needsTier ?? 'growth']}
                      </span>
                    </button>
                  );
                }
                return (
                  <button key={item.label} onClick={() => handleNavClick(item.path)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-sm font-semibold w-full text-left ${pathname.includes(item.path) ? 'bg-forest text-white shadow-sm' : 'text-ink-soft hover:bg-paper-dark hover:text-ink'}`}>
                    <item.icon size={16} className="shrink-0" />{item.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3 border-t border-border shrink-0 flex flex-col gap-2">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-paper-dark">
          <div className="w-8 h-8 bg-forest rounded-full flex items-center justify-center shrink-0">
            <span className="text-white text-sm font-bold">{avatarLetter}</span>
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-ink text-sm font-semibold truncate leading-none">{user?.name ?? 'Admin'}</span>
            <span className="text-[11px] text-forest font-semibold uppercase tracking-widest leading-none mt-0.5">{user?.role ?? 'admin'}</span>
          </div>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-crimson hover:bg-crimson-light w-full text-sm font-semibold transition-all duration-200">
          <LogOut size={16} className="shrink-0" /> Logout
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full bg-paper flex font-jakarta">
      <div className="w-64 bg-paper border-r border-border hidden md:flex flex-col shrink-0 h-screen sticky top-0 z-40">
        <div className="flex items-center px-5 py-4 border-b border-border shrink-0 bg-gradient-to-r from-forest/10 to-paper"><Logo /></div>
        <NavLinks />
      </div>

      {mobileNavOpen && <div className="md:hidden fixed inset-0 bg-overlay z-50 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />}
      <div className={`md:hidden fixed top-0 left-0 h-full w-72 bg-paper z-[60] flex flex-col shadow-2xl transition-transform duration-300 ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'}`} aria-label="Navigation menu">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border shrink-0 bg-gradient-to-r from-forest/10 to-paper">
          <Logo />
          <button onClick={() => setMobileNavOpen(false)} className="p-2 text-ink-soft hover:text-ink rounded-xl transition-colors" aria-label="Close navigation menu"><X size={20} /></button>
        </div>
        <NavLinks />
      </div>

      <main className="flex-1 flex flex-col min-w-0 overflow-auto h-screen relative">
        <div className="md:hidden h-14 border-b border-border bg-gradient-to-r from-forest/10 to-paper flex items-center justify-between px-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileNavOpen(true)} className="p-2 -ml-1 text-ink rounded-xl hover:bg-paper-dark" aria-label="Open navigation"><Menu size={22} /></button>
            <Logo />
          </div>
          <button onClick={handleLogout} className="p-2 text-crimson hover:bg-crimson-light rounded-xl" aria-label="Logout"><LogOut size={20} /></button>
        </div>
        {plan && <PlanBanner daysRemaining={plan.days_remaining} tier={plan.plan_tier} expiresAt={plan.plan_expires_at} />}
        {children}
      </main>

      {upgradeModal && (
        <div className="fixed inset-0 z-[100] bg-overlay flex items-end md:items-center justify-center p-4" onClick={(event) => { if (event.target === event.currentTarget) setUpgradeModal(null); }}>
          <div className="w-full max-w-sm bg-paper rounded-2xl border border-border shadow-2xl p-5">
            <h2 className="font-fraunces text-xl font-bold text-ink">Feature locked</h2>
            <p className="mt-2 text-sm text-ink-soft">
              {upgradeModal.label} requires the <span className="font-bold text-saffron">{TIER_LABELS[upgradeModal.tier] ?? upgradeModal.tier}</span> plan. Contact Swad Link support to unlock it for this cafe.
            </p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setUpgradeModal(null)} className="flex-1 h-11 rounded-xl border border-border text-sm font-semibold text-ink hover:bg-paper-dark transition-colors">
                Close
              </button>
              <button onClick={() => window.open('mailto:hello@swadlink.com?subject=Plan Upgrade Request', '_blank')} className="flex-1 h-11 rounded-xl bg-saffron text-white text-sm font-bold hover:bg-saffron-dark transition-colors">
                Contact Support
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
