'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Check, Lock, Zap } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const TIERS = [
  {
    name: 'Starter',
    label: 'Rs. 999 / mo',
    description: 'For cafes that need a live menu, QR entry, and basic reporting.',
    accent: '#C67C4E',
    featured: false,
    features: ['Menu management', 'QR customer menu', 'Basic dashboard', 'Reports access', 'Cafe public profile'],
    locked: ['Tables, staff, POS, kitchen', 'Inventory, loyalty, coupons'],
  },
  {
    name: 'Growth',
    label: 'Rs. 2,499 / mo',
    description: 'For active dine-in operations with staff workflows and order control.',
    accent: '#92400E',
    featured: true,
    features: ['Everything in Starter', 'Tables and QR ordering', 'Orders, waiter POS, kitchen', 'Reviews and replies', 'Staff and customer management'],
    locked: ['Inventory', 'Loyalty streaks', 'Coupons', 'Custom customer theme'],
  },
  {
    name: 'Business',
    label: 'Rs. 4,999 / mo',
    description: 'For cafes that want full operations plus branded customer experience.',
    accent: '#15803D',
    featured: false,
    features: ['Everything in Growth', 'Inventory and stock tracking', 'Loyalty, streaks, coupons', 'Advanced reports', 'Custom customer UI themes'],
    locked: [],
  },
];

const TRIAL_PERKS = ['14-day trial', 'Growth-level access', 'No setup fee', 'Upgrade when ready'];

export default function Pricing() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="pricing" className="bg-[#FBF1DF] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: EASE }} className="text-center mb-6">
          <span className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">Plan-gated modules</span>
          <h2 className="text-4xl md:text-5xl font-satoshi font-bold text-[#111111] tracking-tight mb-4">Start with QR. Grow into operations.</h2>
          <p className="text-[#6B4220] font-satoshi max-w-xl mx-auto leading-relaxed">Trial cafes receive Growth-level access for 14 days. Business unlocks inventory, loyalty campaigns, coupons, and customer UI customization.</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={inView ? { opacity: 1, scale: 1 } : {}} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }} className="mb-10 flex flex-wrap items-center justify-center gap-3 bg-[#44260F] text-white rounded-2xl px-6 py-4 mx-auto max-w-3xl">
          <div className="flex items-center gap-2 shrink-0 mr-2">
            <Zap size={18} className="text-[#F59E0B] fill-[#F59E0B]" />
            <span className="font-satoshi font-bold text-lg">Trial included</span>
          </div>
          {TRIAL_PERKS.map((perk) => <span key={perk} className="flex items-center gap-1.5 text-sm font-satoshi text-white/80"><Check size={12} className="text-[#4ADE80] shrink-0" /> {perk}</span>)}
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {TIERS.map((tier, i) => (
            <motion.div key={tier.name} initial={{ opacity: 0, y: 40 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.7, ease: EASE, delay: 0.15 + i * 0.1 }} className={`relative flex flex-col rounded-2xl border p-7 ${tier.featured ? 'bg-[#44260F] border-[#44260F] shadow-2xl shadow-[#44260F]/30 scale-[1.02]' : 'bg-white border-[#F0E3CC] hover:border-[#E0CBA3] hover:shadow-lg transition-all'}`}>
              {tier.featured && <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#F59E0B] text-[#44260F] text-[11px] font-satoshi font-bold uppercase tracking-widest px-4 py-1 rounded-full shadow">Trial match</div>}
              <div className="mb-5">
                <span className={`inline-block text-xs font-satoshi font-bold uppercase tracking-[0.12em] mb-3 ${tier.featured ? 'text-[#F59E0B]' : 'text-[#92400E]'}`}>{tier.name}</span>
                <p className={`text-3xl font-satoshi font-bold mb-1 ${tier.featured ? 'text-white' : 'text-[#111111]'}`}>{tier.label}</p>
                <p className={`text-sm font-satoshi leading-relaxed ${tier.featured ? 'text-white/70' : 'text-[#6B4220]'}`}>{tier.description}</p>
              </div>
              <ul className="flex flex-col gap-2.5 mb-6 flex-1">
                {tier.features.map((feature) => <li key={feature} className="flex items-start gap-2.5"><Check size={14} className={`mt-0.5 shrink-0 ${tier.featured ? 'text-[#4ADE80]' : 'text-[#15803D]'}`} /><span className={`text-sm font-satoshi ${tier.featured ? 'text-white/90' : 'text-[#44260F]'}`}>{feature}</span></li>)}
              </ul>
              {tier.locked.length > 0 && <div className={`mb-6 rounded-xl p-3 ${tier.featured ? 'bg-white/10' : 'bg-[#FBF1DF]'}`}><p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${tier.featured ? 'text-white/50' : 'text-[#6B4220]/70'}`}>Upgrade unlocks</p>{tier.locked.map((item) => <p key={item} className={`flex items-center gap-1.5 text-xs mb-1 ${tier.featured ? 'text-white/65' : 'text-[#6B4220]'}`}><Lock size={11} /> {item}</p>)}</div>}
              <a href="/request-cafe" className={`mt-auto w-full flex items-center justify-center rounded-full py-3 text-sm font-satoshi font-semibold transition-all ${tier.featured ? 'bg-[#F59E0B] text-[#44260F] hover:bg-[#D97706]' : 'border border-[#92400E]/30 text-[#92400E] hover:bg-[#FBEAD7] bg-white'}`}>Request cafe account</a>
            </motion.div>
          ))}
        </div>

        <motion.p initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : {}} transition={{ duration: 0.6, ease: EASE, delay: 0.5 }} className="mt-8 text-center text-sm text-[#6B4220] font-satoshi">
          Plan access is enforced in the owner/admin UI and backend API. Contact <a href="mailto:hello@swadlink.com" className="underline hover:text-[#92400E]">hello@swadlink.com</a> for annual billing.
        </motion.p>
      </div>
    </section>
  );
}