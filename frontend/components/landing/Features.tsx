'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import {
  ChefHat, ClipboardList, Palette, Package, QrCode,
  Star, Ticket, UserCog, Users,
} from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const FEATURE_GROUPS = [
  {
    group: 'For Guests',
    color: '#3B82F6',
    items: [
      { icon: QrCode, title: 'QR & Live Tracking', text: 'Scan to order, and watch a live progress tracker as your food moves from kitchen to table.' },
      { icon: Star, title: 'Reviews & Loyalty', text: 'Leave post-order feedback and earn configurable loyalty points to redeem on future visits.', plan: 'Growth+' },
      { icon: Users, title: 'Customer Accounts', text: 'Log in to view active orders, track order history, redeem loyalty, and continue from any QR.', plan: 'Growth+' },
    ],
  },
  {
    group: 'For Cafe Owners',
    color: '#92400E',
    items: [
      { icon: ClipboardList, title: 'Visual Floor Plan', text: 'Design your cafe layout with a drag-and-drop spatial editor and view live table statuses.', plan: 'Growth+' },
      { icon: Palette, title: 'Branded Experience', text: 'Configure custom themes, brand colors, and fonts for the customer-facing mobile menu.', plan: 'Business' },
      { icon: Package, title: 'Inventory & Expenses', text: 'Monitor low-stock alerts and track P&L via real-time expense donut charts and inclusive VAT billing.', plan: 'Business' },
    ],
  },
  {
    group: 'For Staff',
    color: '#F97316',
    items: [
      { icon: ChefHat, title: 'Live KDS & POS', text: 'Real-time kitchen display and Waiter POS with instant WebSocket updates and order handling.', plan: 'Growth+' },
      { icon: Ticket, title: 'Discount Engine', text: 'Create exact percentage or flat-rate coupon codes with live application previews.', plan: 'Business' },
      { icon: UserCog, title: 'Role-Based Flow', text: 'Dedicated, scoped workflows for Waiters, Kitchen Staff, Cashiers, and Administrators.' },
    ],
  },
];

type FeatureItem = { icon: typeof QrCode; title: string; text: string; plan?: string };

const PLAN_BADGE: Record<string, { bg: string; text: string }> = {
  'Growth+': { bg: '#F0FBF4', text: '#15803D' },
  'Business': { bg: '#FBF1E8', text: '#92400E' },
};

function FeatureCard({ icon: Icon, title, text, plan, color, index }: FeatureItem & { color: string; index: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const badge = plan ? PLAN_BADGE[plan] : null;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, ease: EASE, delay: (index % 3) * 0.08 }}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
      className="group relative bg-white rounded-2xl p-5 border border-[#F0E3CC] hover:border-[#D4B896] hover:shadow-[0_8px_32px_rgba(146,64,14,0.08)] transition-all duration-300 cursor-default"
    >
      <div
        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{ background: `radial-gradient(ellipse at 0% 0%, ${color}0d 0%, transparent 55%)` }}
      />
      <div className="flex items-start justify-between mb-4">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 duration-300"
          style={{ background: `${color}15` }}
        >
          <Icon size={19} style={{ color }} />
        </div>
        {badge && (
          <span
            className="text-[10px] font-jakarta font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
            style={{ background: badge.bg, color: badge.text }}
          >
            {plan}
          </span>
        )}
      </div>
      <h3 className="font-jakarta font-bold text-[#1C1208] text-[15px] mb-1.5 leading-snug">{title}</h3>
      <p className="text-sm text-[#6B4220]/80 font-jakarta leading-relaxed">{text}</p>
    </motion.div>
  );
}

function FeatureGroup({ group, color, items, globalOffset }: { group: string; color: string; items: FeatureItem[]; globalOffset: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <div>
      <motion.div
        ref={ref}
        initial={{ opacity: 0, x: -20 }}
        animate={inView ? { opacity: 1, x: 0 } : {}}
        transition={{ duration: 0.6, ease: EASE }}
        className="flex items-center gap-3 mb-6"
      >
        <span className="h-px w-10" style={{ background: color, opacity: 0.35 }} />
        <span className="text-xs font-jakarta font-bold uppercase tracking-[0.15em]" style={{ color }}>{group}</span>
      </motion.div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((f, i) => (
          <FeatureCard key={f.title} icon={f.icon} title={f.title} text={f.text} plan={f.plan} color={color} index={globalOffset + i} />
        ))}
      </div>
    </div>
  );
}

export default function Features() {
  const headRef = useRef(null);
  const headInView = useInView(headRef, { once: true, margin: '-80px' });

  return (
    <section id="features" className="bg-[#FFFBF3] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div
          ref={headRef}
          initial={{ opacity: 0, y: 30 }}
          animate={headInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-20"
        >
          <span className="inline-flex items-center gap-2 bg-[#92400E]/8 border border-[#92400E]/15 rounded-full px-4 py-1.5 text-xs font-jakarta font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5">
            Every role, every flow
          </span>
          <h2 className="text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-4">
            Built for every person<br className="hidden sm:block" /> in your cafe.
          </h2>
          <p className="text-[#6B4220] font-jakarta max-w-xl mx-auto leading-relaxed text-lg">
            Swad Link separates every job into the right page — from the guest scanning a QR code to the cafe team running service.
          </p>
        </motion.div>

        <div className="flex flex-col gap-16">
          {FEATURE_GROUPS.map((group, gi) => (
            <FeatureGroup key={group.group} {...group} globalOffset={gi * 3} />
          ))}
        </div>
      </div>
    </section>
  );
}