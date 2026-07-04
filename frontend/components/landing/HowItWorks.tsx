'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { BadgeCheck, ClipboardList, ChefHat, Palette, QrCode } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const STEPS = [
  { step: '01', icon: ClipboardList, title: 'Request a cafe account', text: 'Submit cafe name, owner contact, phone, WhatsApp, location, and notes from the request page.', accent: '#C67C4E' },
  { step: '02', icon: BadgeCheck, title: 'Platform admin approves', text: 'The platform team reviews the request, creates the cafe, assigns owner access, and starts the trial.', accent: '#15803D' },
  { step: '03', icon: Palette, title: 'Owner configures the cafe', text: 'Set cafe profile, cover image, menu, tables, QR codes, staff, and Business customer theme when available.', accent: '#92400E' },
  { step: '04', icon: QrCode, title: 'Customers scan and order', text: 'Guests use table QR sessions to browse, place orders, apply coupons, and track order status.', accent: '#3B82F6' },
  { step: '05', icon: ChefHat, title: 'Staff fulfills in real time', text: 'Waiter POS, kitchen display, orders, and cashier pages keep service moving from order to bill.', accent: '#F97316' },
];

function StepCard({ s, i }: { s: typeof STEPS[0]; i: number }) {
  const stepRef = useRef(null);
  const stepInView = useInView(stepRef, { once: true, margin: '-60px' });
  const Icon = s.icon;
  return (
    <motion.div ref={stepRef} initial={{ opacity: 0, y: 40 }} animate={stepInView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: EASE, delay: i * 0.1 }} className="relative flex flex-col items-center text-center">
      <div className="w-[104px] h-[104px] rounded-2xl flex flex-col items-center justify-center mb-6 shadow-md bg-white relative z-10" style={{ border: `1.5px solid ${s.accent}40` }}>
        <Icon size={28} style={{ color: s.accent }} />
        <span className="text-[10px] font-satoshi font-bold mt-1.5" style={{ color: s.accent }}>STEP {s.step}</span>
      </div>
      <h3 className="font-satoshi font-bold text-[#111111] text-lg mb-2">{s.title}</h3>
      <p className="text-sm text-[#6B4220] font-satoshi leading-relaxed max-w-[230px]">{s.text}</p>
    </motion.div>
  );
}

export default function HowItWorks() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="how-it-works" className="bg-[#FFFBF3] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: EASE }} className="text-center mb-20">
          <span className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">Operational flow</span>
          <h2 className="text-4xl md:text-5xl font-satoshi font-bold text-[#111111] tracking-tight mb-4">
            From cafe request to completed order.
          </h2>
          <p className="text-[#6B4220] font-satoshi max-w-2xl mx-auto leading-relaxed">
            Swad Link starts with platform approval, then moves through owner setup, customer QR ordering, staff fulfillment, and reporting.
          </p>
        </motion.div>

        <div className="relative">
          <div className="hidden lg:block absolute top-[52px] left-[10%] right-[10%] h-px bg-gradient-to-r from-transparent via-[#92400E]/20 to-transparent" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-6">
            {STEPS.map((s, i) => <StepCard key={s.step} s={s} i={i} />)}
          </div>
        </div>
      </div>
    </section>
  );
}