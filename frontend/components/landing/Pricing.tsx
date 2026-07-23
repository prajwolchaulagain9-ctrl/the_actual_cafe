'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Check, ArrowRight } from 'lucide-react';
import Link from 'next/link';

const EASE = [0.16, 1, 0.3, 1] as const;

const TRIAL_FEATURES = [
  'Full access to all features',
  'Unlimited orders & tables',
  'Staff accounts & kitchen display',
  'Customer accounts & loyalty',
  'Analytics & reporting',
  'Email support',
];

const PRO_FEATURES = [
  'Everything in trial, forever',
  'Multi-branch support',
  'Priority support & onboarding',
  'Custom branding & themes',
  'Advanced analytics & exports',
  'Dedicated account manager',
];

export default function Pricing() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="pricing" ref={ref} className="py-24 md:py-32 bg-paper">
      <div className="max-w-5xl mx-auto px-5 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-center mb-16"
        >
          <h2 className="font-fraunces text-3xl md:text-4xl font-bold text-ink">
            Simple, transparent pricing
          </h2>
          <p className="mt-4 text-ink-soft text-base md:text-lg max-w-xl mx-auto">
            Start free, upgrade when you&apos;re ready. No hidden fees, no surprises.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6 md:gap-8">
          {/* Trial Card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            className="rounded-2xl border border-border bg-white p-8 flex flex-col"
          >
            <div className="mb-6">
              <p className="text-sm font-semibold text-ink-soft uppercase tracking-wider">Free Trial</p>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="font-fraunces text-4xl font-bold text-ink">Rs 0</span>
                <span className="text-ink-soft text-sm">/14 days</span>
              </div>
              <p className="mt-2 text-sm text-ink-soft">
                Full access, no credit card required.
              </p>
            </div>

            <ul className="space-y-3 flex-1">
              {TRIAL_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-ink">
                  <Check size={16} className="text-forest mt-0.5 shrink-0" />
                  {f}
                </li>
              ))}
            </ul>

            <Link
              href="/request-cafe?plan=trial"
              className="mt-8 flex items-center justify-center gap-2 h-12 rounded-xl border-2 border-ink text-ink font-semibold text-sm hover:bg-ink hover:text-white transition-colors"
            >
              Start free trial
              <ArrowRight size={15} />
            </Link>
          </motion.div>

          {/* Pro Card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
            className="rounded-2xl border-2 border-saffron bg-white p-8 flex flex-col relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 bg-saffron text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-bl-xl">
              Popular
            </div>

            <div className="mb-6">
              <p className="text-sm font-semibold text-saffron uppercase tracking-wider">Pro</p>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="font-fraunces text-4xl font-bold text-ink">Rs 999</span>
                <span className="text-ink-soft text-sm">/month</span>
              </div>
              <p className="mt-2 text-sm text-ink-soft">
                Everything you need to run your cafe.
              </p>
            </div>

            <ul className="space-y-3 flex-1">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-ink">
                  <Check size={16} className="text-saffron mt-0.5 shrink-0" />
                  {f}
                </li>
              ))}
            </ul>

            <Link
              href="/request-cafe?plan=subscribed"
              className="mt-8 flex items-center justify-center gap-2 h-12 rounded-xl bg-saffron text-white font-semibold text-sm hover:bg-saffron-dark transition-colors"
            >
              Get started
              <ArrowRight size={15} />
            </Link>
          </motion.div>
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.6, delay: 0.4, ease: EASE }}
          className="text-center text-sm text-ink-soft mt-10"
        >
          Need a custom plan for multiple branches? <Link href="/contact" className="text-saffron font-medium hover:underline">Contact us</Link>
        </motion.p>
      </div>
    </section>
  );
}
