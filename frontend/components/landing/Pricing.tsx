'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Check, Zap, ArrowRight } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const TIERS = [
  {
    name: 'Trial',
    price: 'Free',
    period: '14 days',
    description: 'The full system, no cost, no card. Set up your cafe and run live operations from day one.',
    accent: '#C67C4E',
    accentBg: '#FBF0E6',
    featured: false,
    slug: 'trial',
    features: ['Menu management & QR ordering', 'Tables, kitchen display & POS', 'Staff management', 'Customer CRM & loyalty', 'Inventory & expenses', 'Reviews, coupons & custom theme'],
  },
  {
    name: 'Quote-based',
    price: 'Contact us',
    period: 'based on scale',
    description: 'Keep the system running with a quote sized to your table count, branch count, and support needs.',
    accent: '#92400E',
    accentBg: '#44260F',
    featured: true,
    slug: 'subscribed',
    features: ['All trial features included', 'Continued QR & dine-in ordering', 'Full analytics & reports', 'WhatsApp customer messaging', 'Multi-branch support', 'Priority support'],
  },
];

const TRIAL_PERKS = ['14-day full access', 'No setup fee', 'No credit card required', 'All features included'];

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
            Scale-based pricing
          </span>
          <h2 className="text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-4">
            Get a quote.<br className="hidden sm:block" /> Based on your scale.
          </h2>
          <p className="text-[#6B4220] font-jakarta max-w-xl mx-auto leading-relaxed text-lg">
            Start with a free trial and access every feature. Subscribe when you&apos;re ready to go live — one plan, full access, no tier decisions.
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start max-w-3xl mx-auto">
          {TIERS.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 40 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, ease: EASE, delay: 0.15 + i * 0.1 }}
              className={`relative flex flex-col rounded-3xl border p-7 ${
                tier.featured
                  ? 'bg-[#44260F] border-[#44260F] shadow-2xl shadow-[#44260F]/30'
                  : 'bg-white border-[#F0E3CC] hover:border-[#D4B896] hover:shadow-xl transition-all duration-300'
              }`}
            >
              {tier.featured && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#F59E0B] text-[#44260F] text-[11px] font-jakarta font-bold uppercase tracking-widest px-4 py-1.5 rounded-full shadow-lg">
                  Full access · All features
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

              <a
                href={`/request-cafe?plan=${tier.slug}`}
                className={`mt-auto w-full flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-jakarta font-semibold transition-all duration-200 group ${
                  tier.featured
                    ? 'bg-[#F59E0B] text-[#44260F] hover:bg-[#D97706] shadow-lg'
                    : 'border border-[#92400E]/25 text-[#92400E] hover:bg-[#FBEAD7] bg-white'
                }`}
              >
                {tier.featured ? 'Request a quote' : 'Start free trial'}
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
            Request a free trial account and explore every feature before committing to a subscription. No card required.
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
          All features are included on the trial. For ongoing use, contact{' '}
          <a href="mailto:hello@swadlink.com" className="underline underline-offset-2 hover:text-[#92400E] transition-colors">hello@swadlink.com</a>{' '}
          for a quote or to request an account.
        </motion.p>
      </div>
    </section>
  );
}