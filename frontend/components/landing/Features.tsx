'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import {
  QrCode, Gift, Scan, BarChart3, Ticket,
  Utensils, Users, Package, Star,
} from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const FEATURES = [
  { icon: QrCode,    title: 'QR Table Ordering',   text: 'Guests scan a table QR and order directly — no app, no waiter wait.',           accent: '#C67C4E' },
  { icon: Gift,      title: 'Loyalty Rewards',      text: 'Built-in points earn on every paid order. Customers redeem for discounts.',      accent: '#22C55E' },
  { icon: Scan,      title: 'QR Scan Gate',         text: 'Customers enter via table QR. Session locks to that table for 2 hours.',        accent: '#3B82F6' },
  { icon: BarChart3, title: 'Live Analytics',        text: 'Revenue, hourly traffic, item performance and payment mix — all live.',         accent: '#8B5CF6' },
  { icon: Ticket,    title: 'Promos & Coupons',      text: 'Create percentage or flat-rate codes with validity windows and usage limits.',  accent: '#F43F5E' },
  { icon: Utensils,  title: 'Kitchen & POS',         text: 'KOT display for kitchen staff. Waiter POS for dine-in. Real-time status.',      accent: '#F97316' },
  { icon: Users,     title: 'Staff Management',      text: 'Role-based access for admins, waiters, kitchen, cashiers. Invite via link.',   accent: '#06B6D4' },
  { icon: Package,   title: 'Inventory Tracking',    text: 'Track stock, set low-stock thresholds, link items to menu for auto-deduction.', accent: '#EAB308' },
  { icon: Star,      title: 'Reviews & Replies',     text: 'Verified post-order reviews. Moderate and reply from the owner portal.',       accent: '#EC4899' },
];

function FeatureCard({ icon: Icon, title, text, accent, index }: typeof FEATURES[0] & { index: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, ease: EASE, delay: (index % 3) * 0.1 }}
      whileHover={{ y: -4, transition: { duration: 0.25 } }}
      className="group relative bg-white rounded-3xl p-6 border border-[#F0E3CC] hover:border-[#E0CBA3] hover:shadow-xl hover:shadow-[#92400E]/5 transition-all duration-300 cursor-default"
    >
      {/* Accent glow on hover */}
      <div
        className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{ background: `radial-gradient(ellipse at 0% 0%, ${accent}10 0%, transparent 60%)` }}
      />
      <div
        className="w-11 h-11 rounded-2xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110 duration-300"
        style={{ background: `${accent}15` }}
      >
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
        {/* Header */}
        <motion.div
          ref={headRef}
          initial={{ opacity: 0, y: 30 }}
          animate={headInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-16"
        >
          <span className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">
            Everything included
          </span>
          <h2 className="text-4xl md:text-5xl font-satoshi font-bold text-[#111111] tracking-tight mb-4">
            One platform.<br className="hidden sm:block" /> Every workflow.
          </h2>
          <p className="text-[#6B4220] font-satoshi max-w-xl mx-auto leading-relaxed">
            No plugins. No extra integrations. Every feature ships with your subscription from day one.
          </p>
        </motion.div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5">
          {FEATURES.map((f, i) => (
            <FeatureCard key={f.title} {...f} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
