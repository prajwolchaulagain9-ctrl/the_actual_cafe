'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import {
  BarChart3, ChefHat, ClipboardList, Palette, Package, QrCode,
  ShieldCheck, Star, Ticket, UserCog, Users, WalletCards,
} from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const FEATURES = [
  { icon: QrCode, title: 'QR menu and table sessions', text: 'Guests scan table QR codes, enter a timed session, browse the live menu, and order without installing an app.', accent: '#3B82F6' },
  { icon: ClipboardList, title: 'Owner and admin portals', text: 'Cafe owners manage dashboard, menu, tables, staff, customer profile, analytics, reviews, and plan-gated modules.', accent: '#92400E' },
  { icon: ChefHat, title: 'Staff POS and kitchen flow', text: 'Waiters, cashiers, and kitchen staff get role-specific pages for POS, KOT, orders, billing, and payment status.', accent: '#F97316' },
  { icon: Users, title: 'Customer accounts', text: 'Customers can register, view active orders, track past orders, manage loyalty, and continue from QR context.', accent: '#06B6D4' },
  { icon: WalletCards, title: 'Subscriptions and plan gates', text: 'Starter, Growth, Business, and Trial tiers unlock the right workflows with upgrade prompts in owner/admin portals.', accent: '#15803D' },
  { icon: Palette, title: 'Business customer themes', text: 'Business cafes can choose presets, fonts, layouts, and colors for the customer menu and checkout experience.', accent: '#DC2626' },
  { icon: Package, title: 'Inventory and stock', text: 'Business cafes track inventory, stock thresholds, unit costs, and operational supply levels from the owner portal.', accent: '#EAB308' },
  { icon: Ticket, title: 'Coupons, loyalty, and streaks', text: 'Create promo codes, reward repeat customers, and run streak-based visit campaigns on Business plans.', accent: '#8B5CF6' },
  { icon: ShieldCheck, title: 'Platform control center', text: 'Platform admins review cafe requests, manage cafes, subscriptions, users, analytics, and activity logs.', accent: '#0F766E' },
  { icon: BarChart3, title: 'Reports and analytics', text: 'Track revenue, order volume, hourly traffic, staff performance, reviews, and platform-level summaries.', accent: '#7C3AED' },
  { icon: Star, title: 'Reviews and replies', text: 'Customers leave post-order reviews, while owners moderate, publish, hide, and reply to feedback.', accent: '#EC4899' },
  { icon: UserCog, title: 'Role-based access', text: 'Separate paths for platform admin, cafe owner, admin, waiter, kitchen staff, cashier, and customer users.', accent: '#475569' },
];

function FeatureCard({ icon: Icon, title, text, accent, index }: typeof FEATURES[0] & { index: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, ease: EASE, delay: (index % 4) * 0.08 }}
      whileHover={{ y: -4, transition: { duration: 0.25 } }}
      className="group relative bg-white rounded-2xl p-5 border border-[#F0E3CC] hover:border-[#E0CBA3] hover:shadow-xl hover:shadow-[#92400E]/5 transition-all duration-300 cursor-default"
    >
      <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" style={{ background: `radial-gradient(ellipse at 0% 0%, ${accent}10 0%, transparent 60%)` }} />
      <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110 duration-300" style={{ background: `${accent}15` }}>
        <Icon size={20} style={{ color: accent }} />
      </div>
      <h3 className="font-satoshi font-bold text-[#111111] text-base mb-2">{title}</h3>
      <p className="text-sm text-[#6B4220] font-satoshi leading-relaxed">{text}</p>
    </motion.div>
  );
}

export default function Features() {
  const headRef = useRef(null);
  const headInView = useInView(headRef, { once: true, margin: '-80px' });

  return (
    <section id="features" className="bg-[#FFFBF3] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div ref={headRef} initial={{ opacity: 0, y: 30 }} animate={headInView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: EASE }} className="text-center mb-16">
          <span className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">Current system modules</span>
          <h2 className="text-4xl md:text-5xl font-satoshi font-bold text-[#111111] tracking-tight mb-4">
            Built as connected pages,<br className="hidden sm:block" /> not a single dashboard.
          </h2>
          <p className="text-[#6B4220] font-satoshi max-w-2xl mx-auto leading-relaxed">
            Swad Link separates every job into the right page: public request flow, QR customer menu, owner/admin operations, staff execution, and platform control.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {FEATURES.map((f, i) => <FeatureCard key={f.title} {...f} index={i} />)}
        </div>
      </div>
    </section>
  );
}