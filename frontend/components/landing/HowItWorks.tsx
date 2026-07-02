'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { ClipboardList, BadgeCheck, Smartphone, BarChart2 } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const STEPS = [
  {
    step: '01',
    icon: ClipboardList,
    title: 'Request a cafe account',
    text: 'Fill the short form at /request-cafe — cafe name, owner details, and your location. Takes 2 minutes.',
    accent: '#C67C4E',
  },
  {
    step: '02',
    icon: BadgeCheck,
    title: 'Get approved & go live',
    text: 'Our team reviews and activates your account within 24 hours. Your 14-day free trial starts automatically.',
    accent: '#15803D',
  },
  {
    step: '03',
    icon: Smartphone,
    title: 'Customers scan & order',
    text: 'Guests scan any table QR, browse the live menu and place orders — no app, no waiter wait.',
    accent: '#3B82F6',
  },
  {
    step: '04',
    icon: BarChart2,
    title: 'You watch the data',
    text: 'Revenue, loyalty activity, popular items and hourly peaks — all live on your owner dashboard.',
    accent: '#8B5CF6',
  },
];

function StepCard({ s, i }: { s: typeof STEPS[0]; i: number }) {
  const stepRef = useRef(null);
  const stepInView = useInView(stepRef, { once: true, margin: '-60px' });
  const Icon = s.icon;
  return (
    <motion.div
      ref={stepRef}
      initial={{ opacity: 0, y: 40 }}
      animate={stepInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.8, ease: EASE, delay: i * 0.12 }}
      className="relative flex flex-col items-center text-center"
    >
      {/* Step bubble */}
      <div
        className="w-[104px] h-[104px] rounded-3xl flex flex-col items-center justify-center mb-6 shadow-md bg-white relative z-10"
        style={{ border: `1.5px solid ${s.accent}40` }}
      >
        <Icon size={28} style={{ color: s.accent }} />
        <span className="text-[10px] font-satoshi font-bold mt-1.5" style={{ color: s.accent }}>
          STEP {s.step}
        </span>
      </div>

      <h3 className="font-satoshi font-bold text-[#111111] text-lg mb-2">{s.title}</h3>
      <p className="text-sm text-[#6B4220] font-satoshi leading-relaxed max-w-[220px]">{s.text}</p>
    </motion.div>
  );
}

export default function HowItWorks() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="how-it-works" className="bg-[#FBF1DF] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        {/* Header */}
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-20"
        >
          <span className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">
            Simple process
          </span>
          <h2 className="text-4xl md:text-5xl font-satoshi font-bold text-[#111111] tracking-tight">
            From setup to first order in a day.
          </h2>
        </motion.div>

        {/* Timeline steps */}
        <div className="relative">
          {/* Connector line — desktop */}
          <div className="hidden lg:block absolute top-[52px] left-[calc(12.5%+2rem)] right-[calc(12.5%+2rem)] h-px bg-gradient-to-r from-transparent via-[#92400E]/20 to-transparent" />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-6">
            {STEPS.map((s, i) => (
              <StepCard key={s.step} s={s} i={i} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
