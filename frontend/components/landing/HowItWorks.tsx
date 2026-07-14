'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { BadgeCheck, ClipboardList, ChefHat, Palette, QrCode } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const STEPS = [
  {
    step: '01', icon: ClipboardList,
    title: 'Request a cafe account',
    text: 'Submit your cafe name, owner contact, location, and notes from the public request page.',
    accent: '#C67C4E', accentBg: '#FBF0E6',
  },
  {
    step: '02', icon: BadgeCheck,
    title: 'Request reviewed and approved',
    text: 'The team reviews your request, creates the cafe, assigns owner access, and starts your trial.',
    accent: '#15803D', accentBg: '#F0FBF4',
  },
  {
    step: '03', icon: Palette,
    title: 'Owner configures the cafe',
    text: 'During your free trial, configure everything: menu, tables, QR codes, staff, and custom theme. All features stay active when you subscribe.',
    accent: '#92400E', accentBg: '#FBF1E8',
  },
  {
    step: '04', icon: QrCode,
    title: 'Customers scan and order',
    text: 'Guests scan the table QR, browse the menu, place orders, and track live status. They can apply coupons, earn loyalty points, and log in to their account.',
    accent: '#3B82F6', accentBg: '#EFF6FF',
  },
  {
    step: '05', icon: ChefHat,
    title: 'Staff fulfills in real time',
    text: 'Staff use POS, kitchen display, and order management to move orders from pending to ready to completed — all in one unified workflow.',
    accent: '#F97316', accentBg: '#FFF7ED',
  },
];

function StepCard({ s, i }: { s: typeof STEPS[0]; i: number }) {
  const stepRef = useRef(null);
  const stepInView = useInView(stepRef, { once: true, margin: '-60px' });
  const Icon = s.icon;
  return (
    <motion.div
      ref={stepRef}
      initial={{ opacity: 0, y: 36 }}
      animate={stepInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, ease: EASE, delay: i * 0.1 }}
      className="relative flex flex-col items-center text-center group"
    >
      {/* Number badge */}
      <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full border-[2.5px] border-white flex items-center justify-center text-[11px] font-jakarta font-bold text-white z-20 shadow-sm"
        style={{ background: s.accent }}>
        {s.step}
      </div>

      {/* Icon card */}
      <div
        className="w-[96px] h-[96px] rounded-3xl flex items-center justify-center mb-6 shadow-[0_4px_20px_rgba(0,0,0,0.06)] relative z-10 transition-transform duration-300 group-hover:-translate-y-1"
        style={{ background: s.accentBg, border: `1.5px solid ${s.accent}25` }}
      >
        <Icon size={36} style={{ color: s.accent }} />
      </div>

      <h3 className="font-fraunces font-bold text-[#1C1208] text-[17px] mb-2 leading-snug">{s.title}</h3>
      <p className="text-sm text-[#6B4220]/80 font-jakarta leading-relaxed max-w-[220px]">{s.text}</p>
    </motion.div>
  );
}

export default function HowItWorks() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="how-it-works" className="py-24 md:py-32" style={{ background: 'linear-gradient(180deg, #FFFBF3 0%, #FBF1DF 100%)' }}>
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-20"
        >
          <span className="inline-flex items-center gap-2 bg-[#92400E]/8 border border-[#92400E]/15 rounded-full px-4 py-1.5 text-xs font-jakarta font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5">
            Operational flow
          </span>
          <h2 className="text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-4">
            From request to<br className="hidden sm:block" /> completed order.
          </h2>
          <p className="text-[#6B4220] font-jakarta max-w-xl mx-auto leading-relaxed text-lg">
            Swad Link starts with a cafe request, then moves through owner setup, customer ordering, and staff fulfillment.
          </p>
        </motion.div>

        <div className="relative">
          {/* Connector line */}
          <div className="hidden lg:block absolute top-[48px] left-[10%] right-[10%] h-px"
            style={{ background: 'linear-gradient(to right, transparent, #92400E22, #92400E33, #92400E22, transparent)' }} />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-6 xl:gap-8">
            {STEPS.map((s, i) => <StepCard key={s.step} s={s} i={i} />)}
          </div>
        </div>
      </div>
    </section>
  );
}