import Image from 'next/image';
import Link from 'next/link';
import {
  BarChart3,
  ChevronRight,
  ClipboardList,
  Coffee,
  Gift,
  Package,
  QrCode,
  Scan,
  ShieldCheck,
  Star,
  Ticket,
  Users,
  Utensils,
  Zap,
} from 'lucide-react';

/* ── DATA ──────────────────────────────────────────────────────────────── */

const FEATURES = [
  {
    icon: QrCode,
    title: 'QR table ordering',
    text: 'Guests scan a table code and order directly — no app download, no waiting for a waiter.',
    color: 'text-saffron',
    bg: 'bg-saffron-light',
  },
  {
    icon: Gift,
    title: 'Loyalty rewards',
    text: 'Built-in points system earns on every paid order. Customers redeem for discounts automatically.',
    color: 'text-forest',
    bg: 'bg-forest-light',
  },
  {
    icon: Scan,
    title: 'QR scan gate',
    text: 'Customers scan a table QR code to enter the menu. Session locks to that table for 2 hours.',
    color: 'text-turmeric',
    bg: 'bg-turmeric-light',
  },
  {
    icon: BarChart3,
    title: 'Live analytics',
    text: 'Revenue, hourly traffic, item performance, and payment mix — all in one owner dashboard.',
    color: 'text-saffron',
    bg: 'bg-saffron-light',
  },
  {
    icon: Ticket,
    title: 'Promo & coupons',
    text: 'Create percentage or flat-rate coupon codes with validity windows and usage limits.',
    color: 'text-crimson',
    bg: 'bg-crimson-light',
  },
  {
    icon: Utensils,
    title: 'Kitchen & POS',
    text: 'KOT display for kitchen staff. Waiter POS for dine-in. Order status pushed in real time.',
    color: 'text-forest',
    bg: 'bg-forest-light',
  },
  {
    icon: Users,
    title: 'Staff management',
    text: 'Role-based access for admins, waiters, kitchen staff and cashiers. Invite via secure setup link.',
    color: 'text-turmeric',
    bg: 'bg-turmeric-light',
  },
  {
    icon: Package,
    title: 'Inventory tracking',
    text: 'Track ingredient stock, set low-stock thresholds, and link items to menu for auto-deduction.',
    color: 'text-saffron',
    bg: 'bg-saffron-light',
  },
  {
    icon: ClipboardList,
    title: 'Reviews & replies',
    text: 'Customers leave verified post-order reviews. You moderate and reply — right from the owner portal.',
    color: 'text-forest',
    bg: 'bg-forest-light',
  },
];

const STATS = [
  { value: '3 min', label: 'Avg setup time' },
  { value: '99.9%', label: 'API uptime SLA' },
  { value: '< 200ms', label: 'Order round-trip' },
  { value: 'NRS', label: 'Natively localised' },
];

const WORKFLOW = [
  {
    step: '01',
    title: 'You register your cafe',
    text: 'Create your profile, upload your menu, set your tables and QR codes in minutes.',
  },
  {
    step: '02',
    title: 'Customers scan & order',
    text: 'Guests scan any table QR, browse the menu and place orders — phone-first, no app needed.',
  },
  {
    step: '03',
    title: 'Staff run the floor',
    text: 'Kitchen sees the KOT live. Waiters manage tables from the POS. No paper slips.',
  },
  {
    step: '04',
    title: 'You watch the data',
    text: 'Revenue, loyalty activity, popular items and hourly peaks — all on one dashboard.',
  },
];

/* ── COMPONENT ─────────────────────────────────────────────────────────── */

export default function SwadSyncLanding() {
  return (
    <div className="min-h-screen bg-paper font-jakarta">

      {/* ── NAV ──────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-5 md:px-10 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-saffron flex items-center justify-center font-bold text-white text-sm shadow-sm">
              SS
            </div>
            <span className="font-fraunces font-semibold text-ink text-lg">SwadSync</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-ink-soft">
            <a href="#features" className="hover:text-ink transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-ink transition-colors">How it works</a>
            <a href="#pricing" className="hover:text-ink transition-colors">Pricing</a>
          </nav>
          <div className="flex items-center gap-3">
            <a
              href="mailto:hello@swadsync.com"
              className="hidden md:inline-flex min-h-9 px-4 rounded-lg border border-border text-sm font-semibold text-ink-soft hover:bg-paper-dark transition-colors items-center"
            >
              Contact sales
            </a>
            <Link
              href="/qr-gate"
              className="min-h-9 px-4 rounded-lg bg-saffron text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-saffron-dark transition-colors"
            >
              <Scan size={15} /> I&apos;m at a Café
            </Link>
          </div>
        </div>
      </header>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        {/* warm background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-saffron-light via-paper to-turmeric-light opacity-60" />
        <div className="absolute top-0 right-0 w-1/2 h-full overflow-hidden opacity-20 pointer-events-none">
          <Image
            src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=1200"
            alt=""
            fill
            aria-hidden="true"
            sizes="50vw"
            className="object-cover object-left"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-transparent to-paper" />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 md:px-10 pt-20 pb-24 md:pt-28 md:pb-32">
          <div className="inline-flex items-center gap-2 bg-saffron-light text-saffron text-xs font-bold px-3 py-1.5 rounded-pill mb-6 uppercase tracking-widest">
            <Zap size={12} /> Built for Nepal cafes
          </div>
          <h1 className="font-fraunces text-5xl md:text-7xl font-semibold leading-[1.05] text-ink max-w-4xl">
            The complete cafe
            <br />
            <span className="text-saffron italic">management system.</span>
          </h1>
          <p className="mt-6 text-ink-soft text-base md:text-xl max-w-2xl leading-relaxed">
            SwadSync gives your cafe QR ordering, loyalty rewards, table reservations, real-time kitchen display, staff POS, inventory, and analytics — in one platform, ready in minutes.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <a
              href="mailto:hello@swadsync.com?subject=SwadSync Demo Request"
              className="min-h-14 rounded-lg bg-saffron text-white px-7 flex items-center justify-center gap-2 font-semibold text-base shadow-elevated hover:bg-saffron-dark transition-colors"
            >
              <Coffee size={20} /> Request a demo
            </a>
            <a
              href="#how-it-works"
              className="min-h-14 rounded-lg border border-border bg-white px-7 flex items-center justify-center gap-2 font-semibold text-base text-ink hover:bg-paper-dark transition-colors"
            >
              See how it works
            </a>
          </div>

          {/* stat strip */}
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-6 max-w-2xl">
            {STATS.map((s) => (
              <div key={s.label}>
                <p className="font-fraunces text-3xl font-semibold text-saffron">{s.value}</p>
                <p className="mt-1 text-sm text-ink-soft">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SOCIAL PROOF ─────────────────────────────────────────────────── */}
      <section className="bg-saffron text-white">
        <div className="max-w-7xl mx-auto px-5 md:px-10 py-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
          {['Himalayan Java House', 'Thamel Brew Co.', 'Lakeside Roastery', 'Patan Courtyard'].map((name) => (
            <div key={name} className="flex items-center gap-2 text-white/80 text-sm font-semibold">
              <Star size={13} className="text-turmeric fill-turmeric" /> {name}
            </div>
          ))}
          <p className="text-white/60 text-xs">and more cafes across Nepal</p>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────────────────────── */}
      <section id="features" className="max-w-7xl mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="text-center mb-14">
          <p className="text-saffron text-sm font-bold uppercase tracking-widest mb-3">Everything included</p>
          <h2 className="font-fraunces text-4xl md:text-5xl font-semibold text-ink">
            One platform. Every workflow.
          </h2>
          <p className="mt-4 text-ink-soft max-w-xl mx-auto text-base md:text-lg">
            No plugins, no integrations to buy. Every feature ships with your subscription from day one.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f) => (
            <div key={f.title} className="bg-white border border-border rounded-lg p-6 hover:shadow-elevated transition-all group">
              <div className={`w-11 h-11 rounded-lg ${f.bg} flex items-center justify-center mb-5 group-hover:scale-110 transition-transform`}>
                <f.icon size={22} className={f.color} />
              </div>
              <h3 className="font-jakarta font-bold text-ink text-base">{f.title}</h3>
              <p className="mt-2 text-sm text-ink-soft leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
      <section id="how-it-works" className="bg-paper-dark">
        <div className="max-w-7xl mx-auto px-5 md:px-10 py-20 md:py-28">
          <div className="text-center mb-14">
            <p className="text-saffron text-sm font-bold uppercase tracking-widest mb-3">Simple process</p>
            <h2 className="font-fraunces text-4xl md:text-5xl font-semibold text-ink">
              From setup to first order in a day.
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {WORKFLOW.map((w, i) => (
              <div key={w.step} className="relative">
                {i < WORKFLOW.length - 1 && (
                  <div className="hidden lg:block absolute top-7 left-[calc(100%-24px)] w-[calc(100%-24px)] h-px bg-border-strong z-0" />
                )}
                <div className="relative z-10 bg-white border border-border rounded-lg p-6">
                  <span className="font-fraunces text-4xl font-semibold text-saffron-light select-none">{w.step}</span>
                  <h3 className="mt-3 font-bold text-ink">{w.title}</h3>
                  <p className="mt-2 text-sm text-ink-soft leading-relaxed">{w.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SCREENSHOT / DEMO PREVIEW ────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-saffron text-sm font-bold uppercase tracking-widest mb-4">Live dashboard</p>
            <h2 className="font-fraunces text-4xl font-semibold text-ink leading-tight">
              Your entire cafe, visible at a glance.
            </h2>
            <p className="mt-4 text-ink-soft leading-relaxed">
              The owner dashboard shows today&apos;s revenue, best-selling items, peak hours, and payment breakdown — updated live. No spreadsheets, no exports.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                'Real-time order status per table',
                'Hourly traffic heatmap',
                'Payment method breakdown',
                'Per-item revenue and quantity',
                'Loyalty points awarded this week',
              ].map((item) => (
                <li key={item} className="flex items-center gap-3 text-sm text-ink-soft">
                  <ShieldCheck size={16} className="text-forest shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
            <a
              href="mailto:hello@swadsync.com?subject=SwadSync Demo Request"
              className="mt-8 inline-flex min-h-12 px-6 rounded-lg bg-saffron text-white font-semibold text-sm items-center gap-2 hover:bg-saffron-dark transition-colors"
            >
              See a live demo <ChevronRight size={16} />
            </a>
          </div>
          <div className="relative h-72 md:h-96 rounded-lg overflow-hidden shadow-xl border border-border">
            <Image
              src="https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=900"
              alt="Cafe interior — SwadSync in use"
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-overlay/40 to-transparent" />
          </div>
        </div>
      </section>

      {/* ── PRICING ──────────────────────────────────────────────────────── */}
      <section id="pricing" className="bg-paper-dark">
        <div className="max-w-5xl mx-auto px-5 md:px-10 py-20 md:py-28 text-center">
          <p className="text-saffron text-sm font-bold uppercase tracking-widest mb-4">Pricing</p>
          <h2 className="font-fraunces text-4xl md:text-5xl font-semibold text-ink">
            Simple, transparent pricing.
          </h2>
          <p className="mt-4 text-ink-soft max-w-lg mx-auto">
            One flat monthly fee covers every feature for your cafe — no per-order fees, no hidden costs.
          </p>
          <div className="mt-12 bg-white border border-border rounded-lg p-8 md:p-12 max-w-md mx-auto shadow-elevated">
            <p className="text-sm font-bold text-saffron uppercase tracking-widest">Cafe plan</p>
            <div className="mt-4 flex items-end justify-center gap-2">
              <span className="font-fraunces text-6xl font-semibold text-ink">NRS 4,999</span>
              <span className="text-ink-soft mb-2">/mo</span>
            </div>
            <p className="mt-3 text-sm text-ink-soft">All features. Unlimited orders. One cafe.</p>
            <ul className="mt-6 space-y-2 text-sm text-ink-soft text-left">
              {[
                'QR ordering + kitchen display',
                'Loyalty & coupon engine',
                'Table reservations',
                'Staff management (unlimited users)',
                'Inventory tracking',
                'Owner analytics dashboard',
                'Review management',
                'Email OTP verification',
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <ShieldCheck size={14} className="text-forest shrink-0" /> {f}
                </li>
              ))}
            </ul>
            <a
              href="mailto:hello@swadsync.com?subject=SwadSync Subscription"
              className="mt-8 w-full min-h-12 rounded-lg bg-saffron text-white font-semibold flex items-center justify-center gap-2 hover:bg-saffron-dark transition-colors"
            >
              Get started <ChevronRight size={16} />
            </a>
          </div>
          <p className="mt-6 text-xs text-ink-soft">
            Need multi-cafe / enterprise pricing? <a href="mailto:hello@swadsync.com" className="text-saffron underline">Contact us</a>.
          </p>
        </div>
      </section>

      {/* ── FINAL CTA ────────────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-5 md:px-10 py-20">
        <div className="bg-saffron rounded-lg p-10 md:p-16 text-center text-white relative overflow-hidden">
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 20% 50%, #fff 0%, transparent 60%)' }} />
          <div className="relative">
            <h2 className="font-fraunces text-4xl md:text-5xl font-semibold">
              Ready to modernise your cafe?
            </h2>
            <p className="mt-4 text-white/80 max-w-xl mx-auto">
              Join Nepal cafes already running on SwadSync. Setup takes less than a day and we&apos;ll help you through every step.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
              <a
                href="mailto:hello@swadsync.com?subject=SwadSync Demo Request"
                className="min-h-14 rounded-lg bg-white text-saffron px-8 flex items-center justify-center gap-2 font-semibold text-base hover:bg-saffron-light transition-colors"
              >
                <Coffee size={20} /> Book a free demo
              </a>
              <Link
                href="/qr-gate"
                className="min-h-14 rounded-lg bg-white/15 border border-white/30 backdrop-blur-md text-white px-8 flex items-center justify-center gap-2 font-semibold text-base hover:bg-white/25 transition-colors"
              >
                <Scan size={20} /> I&apos;m at a Café
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────── */}
      <footer className="border-t border-border bg-white">
        <div className="max-w-7xl mx-auto px-5 md:px-10 py-8 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-saffron flex items-center justify-center font-bold text-white text-xs">SS</div>
            <span className="font-fraunces font-semibold text-ink">SwadSync</span>
          </div>
          <div className="flex items-center gap-6 text-sm text-ink-soft">
            <a href="mailto:hello@swadsync.com" className="hover:text-ink transition-colors">hello@swadsync.com</a>
            <a href="#features" className="hover:text-ink transition-colors">Features</a>
            <a href="#pricing" className="hover:text-ink transition-colors">Pricing</a>
          </div>
          <p className="text-xs text-ink-soft">© 2026 SwadSync. All rights reserved.</p>
        </div>
      </footer>

    </div>
  );
}
