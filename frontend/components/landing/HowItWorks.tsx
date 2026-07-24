'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Send, UtensilsCrossed, QrCode, Sparkles } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const STEPS = [
  {
    number: '01',
    icon: Send,
    title: 'Request access',
    description: 'Fill out a short form — we review your details and set up your café profile within 24 hours. No credit card needed.',
    color: 'text-[#92400E]',
    bg: 'bg-[#FEF0D8]',
    border: 'border-[#F6D9A8]',
    numberColor: 'text-[#92400E]',
    numberBg: 'bg-[#FEF0D8]',
  },
  {
    number: '02',
    icon: UtensilsCrossed,
    title: 'Set up your menu',
    description: 'Add items, set prices, organize categories, and upload photos. Import from a spreadsheet or enter manually.',
    color: 'text-[#0F766E]',
    bg: 'bg-[#CCFBF1]',
    border: 'border-[#99F6E4]',
    numberColor: 'text-[#0F766E]',
    numberBg: 'bg-[#CCFBF1]',
  },
  {
    number: '03',
    icon: QrCode,
    title: 'Print & go live',
    description: 'Print QR codes for each table and start accepting orders. Your customers need no app — just their phone camera.',
    color: 'text-[#7C3AED]',
    bg: 'bg-[#F5F3FF]',
    border: 'border-[#DDD6FE]',
    numberColor: 'text-[#7C3AED]',
    numberBg: 'bg-[#F5F3FF]',
  },
];

export default function HowItWorks() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <section ref={ref} id="how-it-works" className="py-24 md:py-32 bg-[#FDFAF5]">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-center mb-16"
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#92400E]/8 border border-[#92400E]/15 text-[#92400E] text-xs font-semibold mb-5">
            <Sparkles size={11} />
            Quick onboarding
          </span>
          <h2 className="font-fraunces text-3xl md:text-4xl lg:text-5xl font-bold text-[#1C0F05] tracking-tight">
            Up and running in 3 steps
          </h2>
          <p className="mt-4 text-[#6B4220] text-base md:text-lg max-w-xl mx-auto leading-relaxed">
            No complex setup or long onboarding. Go from sign-up to live orders in a single afternoon.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          {/* Connector lines on desktop */}
          <div className="hidden md:block absolute top-[3.25rem] left-[calc(16.67%+40px)] right-[calc(16.67%+40px)] h-px bg-gradient-to-r from-[#F6D9A8] via-[#D4A574]/50 to-[#DDD6FE]" />

          {STEPS.map((step, i) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 24 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.12, ease: EASE }}
              className={`relative flex flex-col rounded-2xl border ${step.border} bg-white p-7 shadow-sm hover:shadow-md transition-shadow duration-200`}
            >
              {/* Step number badge */}
              <div className={`w-12 h-12 rounded-2xl ${step.bg} border ${step.border} flex items-center justify-center mb-5 shrink-0`}>
                <step.icon size={20} className={step.color} />
              </div>
              <span className={`text-[10px] font-bold ${step.color} uppercase tracking-widest mb-2`}>
                Step {step.number}
              </span>
              <h3 className="font-fraunces text-xl font-bold text-[#1C0F05] mb-3">{step.title}</h3>
              <p className="text-[#6B4220] text-sm leading-relaxed">{step.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
