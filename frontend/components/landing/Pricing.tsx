'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Check, Zap } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const TIERS = [
  {
    name: 'Starter',
    price: '999',
    label: 'Rs. 999 / mo',
    description: 'Perfect for small cafés that want digital menus and QR ordering.',
    accent: '#C67C4E',
    featured: false,
    features: [
      'QR table ordering',
      'Menu management',
      'Basic analytics',
      'Customer-facing menu',
      'Cafe profile page',
    ],
  },
  {
    name: 'Growth',
    price: '2,499',
    label: 'Rs. 2,499 / mo',
    description: 'Everything a busy café needs — orders, kitchen, POS, and loyalty.',
    accent: '#92400E',
    featured: true,
    features: [
      'Everything in Starter',
      'Table & dine-in ordering',
      'Kitchen Display (KOT)',
      'Waiter POS & cashier',
      'Staff management',
      'Customer loyalty points',
      'Reviews & replies',
      'Order tracking',
    ],
  },
  {
    name: 'Business',
    price: '4,999',
    label: 'Rs. 4,999 / mo',
    description: 'Full-stack operations for high-volume cafés and multi-outlet owners.',
    accent: '#15803D',
    featured: false,
    features: [
      'Everything in Growth',
      'Inventory & stock tracking',
      'Loyalty streaks',
      'Promo codes & coupons',
      'Advanced reports',
      'Customer database',
      'Priority support',
    ],
  },
];

const TRIAL_PERKS = [
  'QR ordering — live in minutes',
  'Kitchen display & POS',
  'Staff accounts & roles',
  'Loyalty points system',
  'Reviews & analytics',
];

export default function Pricing() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="pricing" className="bg-[#FBF1DF] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        {/* Header */}
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-6"
        >
          <span className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">
            Transparent pricing
          </span>
          <h2 className="text-4xl md:text-5xl font-satoshi font-bold text-[#111111] tracking-tight mb-4">
            Pay as your café grows.
          </h2>
          <p className="text-[#6B4220] font-satoshi max-w-lg mx-auto leading-relaxed">
            Start free for 14 days with full Growth features. No credit card needed.
          </p>
        </motion.div>

        {/* 14-day trial banner */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={inView ? { opacity: 1, scale: 1 } : {}}
          transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
          className="mb-10 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-8 bg-[#44260F] text-white rounded-2xl px-6 py-4 mx-auto max-w-2xl"
        >
          <div className="flex items-center gap-2 shrink-0">
            <Zap size={18} className="text-[#F59E0B] fill-[#F59E0B]" />
            <span className="font-satoshi font-bold text-lg">14-day free trial</span>
          </div>
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            {TRIAL_PERKS.map((perk) => (
              <span key={perk} className="flex items-center gap-1.5 text-sm font-satoshi text-white/80">
                <Check size={12} className="text-[#4ADE80] shrink-0" /> {perk}
              </span>
            ))}
          </div>
        </motion.div>

        {/* Tier cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {TIERS.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 40 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, ease: EASE, delay: 0.15 + i * 0.1 }}
              className={`relative flex flex-col rounded-3xl border p-7 ${
                tier.featured
                  ? 'bg-[#44260F] border-[#44260F] shadow-2xl shadow-[#44260F]/30 scale-[1.02]'
                  : 'bg-white border-[#F0E3CC] hover:border-[#E0CBA3] hover:shadow-lg transition-all'
              }`}
            >
              {tier.featured && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#F59E0B] text-[#44260F] text-[11px] font-satoshi font-bold uppercase tracking-widest px-4 py-1 rounded-full shadow">
                  Most popular
                </div>
              )}

              <div className="mb-5">
                <span
                  className={`inline-block text-xs font-satoshi font-bold uppercase tracking-[0.12em] mb-3 ${
                    tier.featured ? 'text-[#F59E0B]' : 'text-[#92400E]'
                  }`}
                >
                  {tier.name}
                </span>
                <p className={`text-3xl font-satoshi font-bold mb-1 ${tier.featured ? 'text-white' : 'text-[#111111]'}`}>
                  {tier.label}
                </p>
                <p className={`text-sm font-satoshi leading-relaxed ${tier.featured ? 'text-white/70' : 'text-[#6B4220]'}`}>
                  {tier.description}
                </p>
              </div>

              <ul className="flex flex-col gap-2.5 mb-8 flex-1">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check
                      size={14}
                      className={`mt-0.5 shrink-0 ${tier.featured ? 'text-[#4ADE80]' : 'text-[#15803D]'}`}
                    />
                    <span className={`text-sm font-satoshi ${tier.featured ? 'text-white/90' : 'text-[#44260F]'}`}>
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>

              <a
                href="/request-cafe"
                className={`mt-auto w-full flex items-center justify-center rounded-full py-3 text-sm font-satoshi font-semibold transition-all ${
                  tier.featured
                    ? 'bg-[#F59E0B] text-[#44260F] hover:bg-[#D97706]'
                    : 'border border-[#92400E]/30 text-[#92400E] hover:bg-[#FBEAD7] bg-white'
                }`}
              >
                Start free trial
              </a>
            </motion.div>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.6, ease: EASE, delay: 0.5 }}
          className="mt-8 text-center text-sm text-[#6B4220] font-satoshi"
        >
          All plans are billed monthly. No setup fees. Cancel anytime. Contact{' '}
          <a href="mailto:hello@swadlink.com" className="underline hover:text-[#92400E]">hello@swadlink.com</a>
          {' '}for annual discounts.
        </motion.p>
      </div>
    </section>
  );
}
