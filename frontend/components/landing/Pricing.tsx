'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Check, Lock, Zap, ArrowRight } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const TIERS = [
  {
    name: 'Starter',
    price: 'Rs. 999',
    period: '/ month',
    description: 'Digital menu, staff management, and POS billing for takeaway or counter-service cafes.',
    accent: '#C67C4E',
    accentBg: '#FBF0E6',
    featured: false,
    features: ['Menu management', 'QR customer menu', 'Staff management', 'POS billing', 'Reports & dashboard', 'Cafe public profile'],
    locked: ['Tables & dine-in ordering', 'Kitchen display (KDS)', 'Customer management', 'Reviews', 'Inventory, loyalty, coupons'],
  },
  {
    name: 'Growth',
    price: 'Rs. 2,499',
    period: '/ month',
    description: 'Full dine-in operations — tables, kitchen workflow, customer tracking, and reviews.',
    accent: '#92400E',
    accentBg: '#44260F',
    featured: true,
    features: ['Everything in Starter', 'Tables & QR ordering', 'Orders & Kitchen display (KDS)', 'Customer management', 'Reviews & replies'],
    locked: ['Inventory & Expense P&L', 'Loyalty program & streaks', 'Coupons & discounts', 'Custom customer theme'],
  },
  {
    name: 'Business',
    price: 'Rs. 4,999',
    period: '/ month',
    description: 'Full operations plus the retention and financial intelligence layer.',
    accent: '#15803D',
    accentBg: '#F0FBF4',
    featured: false,
    features: ['Everything in Growth', 'Inventory & stock tracking', 'Expenses & real-time P&L', 'Loyalty program & streak rewards', 'Coupons & discount campaigns', 'Custom customer UI theme'],
    locked: [],
  },
];

const TRIAL_PERKS = ['14-day full Business access', 'No setup fee', 'No credit card required', 'Upgrade when ready'];

export default function Pricing() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="pricing" className="bg-[#FBF1DF] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">

        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-14"
        >
          <span className="inline-flex items-center gap-2 bg-[#92400E]/8 border border-[#92400E]/15 rounded-full px-4 py-1.5 text-xs font-jakarta font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5">
            Transparent pricing
          </span>
          <h2 className="text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-4">
            Start with QR.<br className="hidden sm:block" /> Grow into operations.
          </h2>
          <p className="text-[#6B4220] font-jakarta max-w-xl mx-auto leading-relaxed text-lg">
          Trial gives you full Business access for 14 days. Starter covers menu, staff, and POS. Growth adds the full dine-in layer. Business unlocks inventory, loyalty, coupons, and custom customer branding.
          </p>
        </motion.div>

        {/* Trial banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
          className="mb-10 flex flex-wrap items-center justify-center gap-4 bg-[#44260F] text-white rounded-2xl px-6 py-4 mx-auto max-w-3xl"
        >
          <div className="flex items-center gap-2 shrink-0">
            <Zap size={18} className="text-[#F59E0B] fill-[#F59E0B]" />
            <span className="font-fraunces font-bold text-lg">Trial included</span>
          </div>
          <div className="hidden sm:block w-px h-5 bg-white/20" />
          {TRIAL_PERKS.map((perk) => (
            <span key={perk} className="flex items-center gap-1.5 text-sm font-jakarta text-white/80">
              <Check size={12} className="text-[#4ADE80] shrink-0" /> {perk}
            </span>
          ))}
        </motion.div>

        {/* Tier cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {TIERS.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 40 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, ease: EASE, delay: 0.15 + i * 0.1 }}
              className={`relative flex flex-col rounded-3xl border p-7 ${
                tier.featured
                  ? 'bg-[#44260F] border-[#44260F] shadow-2xl shadow-[#44260F]/30 md:-translate-y-3 md:scale-[1.02]'
                  : 'bg-white border-[#F0E3CC] hover:border-[#D4B896] hover:shadow-xl transition-all duration-300'
              }`}
            >
              {tier.featured && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#F59E0B] text-[#44260F] text-[11px] font-jakarta font-bold uppercase tracking-widest px-4 py-1.5 rounded-full shadow-lg">
                  Trial match · Most popular
                </div>
              )}

              <div className="mb-6">
                <span className={`inline-block text-xs font-jakarta font-bold uppercase tracking-[0.12em] mb-3 ${tier.featured ? 'text-[#F59E0B]' : 'text-[#92400E]'}`}>
                  {tier.name}
                </span>
                <div className="flex items-baseline gap-1 mb-1">
                  <p className={`text-3xl font-fraunces font-bold ${tier.featured ? 'text-white' : 'text-[#1C1208]'}`}>{tier.price}</p>
                  <span className={`text-sm font-jakarta ${tier.featured ? 'text-white/60' : 'text-[#6B4220]/70'}`}>{tier.period}</span>
                </div>
                <p className={`text-sm font-jakarta leading-relaxed ${tier.featured ? 'text-white/70' : 'text-[#6B4220]'}`}>{tier.description}</p>
              </div>

              <ul className="flex flex-col gap-2.5 mb-6 flex-1">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check size={14} className={`mt-0.5 shrink-0 ${tier.featured ? 'text-[#4ADE80]' : 'text-[#15803D]'}`} />
                    <span className={`text-sm font-jakarta ${tier.featured ? 'text-white/90' : 'text-[#44260F]'}`}>{feature}</span>
                  </li>
                ))}
              </ul>

              {tier.locked.length > 0 && (
                <div className={`mb-6 rounded-2xl p-4 ${tier.featured ? 'bg-white/8 border border-white/10' : 'bg-[#FBF1DF] border border-[#F0E3CC]'}`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-2.5 ${tier.featured ? 'text-white/40' : 'text-[#6B4220]/60'}`}>Upgrade to unlock</p>
                  {tier.locked.map((item) => (
                    <p key={item} className={`flex items-center gap-1.5 text-xs mb-1.5 ${tier.featured ? 'text-white/55' : 'text-[#6B4220]'}`}>
                      <Lock size={10} className="shrink-0" /> {item}
                    </p>
                  ))}
                </div>
              )}

              <a
                href={`/request-cafe?plan=${tier.name.toLowerCase()}`}
                className={`mt-auto w-full flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-jakarta font-semibold transition-all duration-200 group ${
                  tier.featured
                    ? 'bg-[#F59E0B] text-[#44260F] hover:bg-[#D97706] shadow-lg'
                    : 'border border-[#92400E]/25 text-[#92400E] hover:bg-[#FBEAD7] bg-white'
                }`}
              >
                Request cafe account
                <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </a>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, ease: EASE, delay: 0.35 }}
          className="mt-8 rounded-3xl border border-[#E8D5B7] bg-white px-6 py-7 text-center shadow-sm"
        >
          <p className="text-xs font-jakarta font-bold uppercase tracking-[0.15em] text-[#92400E]">Prefer to try first?</p>
          <h3 className="mt-2 text-2xl font-fraunces font-bold text-[#1C1208]">Get a free trial</h3>
          <p className="mt-2 text-sm text-[#6B4220] font-jakarta max-w-2xl mx-auto leading-relaxed">
            Use the separate free-trial request if you want the system provisioned on a 14-day trial instead of requesting Starter, Growth, or Business directly.
          </p>
          <a
            href="/request-cafe?plan=trial"
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#44260F] px-6 py-3 text-sm font-jakarta font-semibold text-white transition-colors hover:bg-[#2A1A0E]"
          >
            Get free trial
            <ArrowRight size={14} />
          </a>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.6, ease: EASE, delay: 0.5 }}
          className="mt-10 text-center text-sm text-[#6B4220] font-jakarta"
        >
          Plan access is enforced in the cafe management UI and backend API. Contact{' '}
          <a href="mailto:hello@swadlink.com" className="underline underline-offset-2 hover:text-[#92400E] transition-colors">hello@swadlink.com</a>{' '}
          for annual billing or custom plans.
        </motion.p>
      </div>
    </section>
  );
}