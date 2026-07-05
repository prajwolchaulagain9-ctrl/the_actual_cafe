'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Coffee, Scan, ShieldCheck } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const METRICS = [
  { value: '14 days', label: 'Growth trial', cls: 'float-card' },
  { value: '5 portals', label: 'Customer, owner, admin, staff, platform', cls: 'float-card-delay' },
  { value: 'QR first', label: 'Scan, order, track', cls: 'float-card-delay2' },
  { value: 'Business', label: 'Custom customer UI', cls: 'float-card-delay3' },
];

const FLOWS = [
  'Guest scans table QR',
  'Order reaches POS and kitchen',
  'Cashier bills and tracks payment',
];

function fadeUp(delay = 0) {
  return {
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.9, ease: EASE, delay },
  };
}

function QRVisual() {
  const modules = [
    1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1,
    1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1,
    1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1,
    1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1,
    1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1,
    1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0,
  ];
  return (
    <div className="relative w-32 h-32 bg-white/90 backdrop-blur-sm rounded-2xl p-2.5 shadow-2xl shadow-black/30 overflow-hidden border border-white/30">
      <div className="grid gap-[1.5px]" style={{ gridTemplateColumns: 'repeat(21, 1fr)' }}>
        {modules.map((m, i) => <div key={i} className={`aspect-square rounded-[1px] ${m ? 'bg-[#44260F]' : 'bg-transparent'}`} />)}
      </div>
      <div className="scan-beam absolute left-2 right-2 h-[2px] rounded-full" style={{ background: 'linear-gradient(to right, transparent, #92400E, transparent)' }} />
      <div className="absolute inset-0 rounded-2xl border-2 border-[#92400E]/30" />
    </div>
  );
}

export default function Hero() {
  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden">
      <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1920&q=80')" }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, rgba(68,38,15,0.86) 0%, rgba(68,38,15,0.68) 56%, rgba(44,20,6,0.82) 100%)' }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, transparent 38%, rgba(44,20,6,0.42) 100%)' }} />

      <div className="absolute inset-0 pointer-events-none hidden lg:block">
        {METRICS.map((metric, index) => (
          <motion.div
            key={metric.label}
            {...fadeUp(0.75 + index * 0.12)}
            className={`absolute ${metric.cls} ${index === 0 ? 'top-[22%] left-[6%]' : index === 1 ? 'top-[18%] right-[6%]' : index === 2 ? 'bottom-[22%] left-[7%]' : 'bottom-[20%] right-[6%]'}`}
          >
            <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 text-center shadow-xl shadow-black/20 max-w-[190px]">
              <p className="text-2xl font-jakarta font-bold text-white">{metric.value}</p>
              <p className="text-xs font-jakarta text-white/70 mt-0.5">{metric.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="relative z-10 flex flex-col items-center text-center px-5 max-w-5xl mx-auto pt-28 pb-20">
        <motion.div {...fadeUp(0.1)}>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur border border-white/20 px-4 py-1.5 text-sm font-jakarta font-medium text-white/90 mb-8 shadow-sm">
            <ShieldCheck size={15} /> Multi-page cafe operations for Nepal
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE, delay: 0.2 }}
          className="text-6xl sm:text-7xl md:text-8xl font-fraunces font-bold text-white leading-[1.0]"
        >
          Swad Link
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE, delay: 0.35 }}
          className="mt-5 text-xl md:text-2xl font-jakarta text-white/82 leading-relaxed max-w-3xl"
        >
          QR ordering, owner controls, staff workflows, customer accounts, and platform administration in one connected web system.
        </motion.p>

        <motion.p {...fadeUp(0.55)} className="max-w-2xl text-base sm:text-lg text-white/68 font-jakarta leading-relaxed mt-6 mb-10">
          Owners manage menus, tables, branding, subscriptions, loyalty, reports, and customer-theme settings. Guests scan, order, pay, review, and track from a mobile-first customer experience.
        </motion.p>

        <motion.div {...fadeUp(0.7)} className="flex flex-col sm:flex-row items-center gap-3 mb-8">
          <motion.a href="/request-cafe" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="flex items-center gap-2 bg-[#92400E] hover:bg-[#78350F] text-white rounded-2xl px-8 py-4 font-jakarta font-semibold text-lg shadow-2xl shadow-[#92400E]/40 transition-colors">
            <Coffee size={18} /> Request a cafe account
          </motion.a>
          <motion.a href="/how-it-works" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} className="flex items-center gap-2 border border-white/40 text-white rounded-2xl px-8 py-4 font-jakarta font-semibold text-lg hover:bg-white/10 backdrop-blur-sm transition-colors">
            See the system flow
          </motion.a>
        </motion.div>

        <motion.div {...fadeUp(0.85)}>
          <Link href="/qr-gate" className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-white/25 text-white/82 font-jakarta font-semibold text-sm hover:bg-white/10 transition-all backdrop-blur-sm">
            <Scan size={15} /> I&apos;m at a cafe: scan and order
          </Link>
        </motion.div>

        <motion.div {...fadeUp(1)} className="mt-14 flex flex-col sm:flex-row items-center gap-8">
          <QRVisual />
          <div className="flex flex-col gap-3 text-left">
            {FLOWS.map((flow, i) => (
              <div key={flow} className="flex items-center gap-2 bg-white/90 backdrop-blur-sm border border-white/30 rounded-xl px-3 py-2 shadow-xl shadow-black/20 text-xs font-jakarta">
                <span className="w-6 h-6 rounded-full bg-[#92400E] text-white flex items-center justify-center text-[10px] font-bold">{i + 1}</span>
                <span className="text-[#44260F] font-semibold">{flow}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-24 pointer-events-none" style={{ background: 'linear-gradient(to bottom, transparent, #FFFBF3)' }} />
    </section>
  );
}