'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Coffee, Scan } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const METRICS = [
  { value: '3 min',  label: 'Avg setup time',    delay: 0,   cls: 'float-card' },
  { value: '99.9%',  label: 'API uptime SLA',    delay: 0.1, cls: 'float-card-delay' },
  { value: '<200ms', label: 'Order round-trip',  delay: 0.2, cls: 'float-card-delay2' },
  { value: 'NRS',    label: 'Natively localised', delay: 0.3, cls: 'float-card-delay3' },
];

const NOTIFS = [
  { table: '4', item: 'Espresso' },
  { table: '7', item: 'Cappuccino' },
  { table: '2', item: 'Croissant' },
];

function fadeUp(delay = 0) {
  return {
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.9, ease: EASE, delay },
  };
}

/* ── Animated QR code ─────────────────────────────────────────────── */
function QRVisual() {
  const modules = [
    1,1,1,1,1,1,1, 0, 1,0,1,1,0, 0, 1,1,1,1,1,1,1,
    1,0,0,0,0,0,1, 0, 1,1,0,0,1, 0, 1,0,0,0,0,0,1,
    1,0,1,1,1,0,1, 0, 0,1,1,0,0, 0, 1,0,1,1,1,0,1,
    1,0,1,1,1,0,1, 0, 1,0,0,1,0, 0, 1,0,1,1,1,0,1,
    1,0,0,0,0,0,1, 0, 0,1,0,0,1, 0, 1,0,0,0,0,0,1,
    1,1,1,1,1,1,1, 0, 1,0,1,0,1, 0, 1,1,1,1,1,1,1,
    0,0,0,0,0,0,0, 0, 0,1,1,0,1, 0, 0,0,0,0,0,0,0,
  ];
  return (
    <div className="relative w-32 h-32 bg-white rounded-2xl p-2.5 shadow-xl shadow-[#92400E]/5 overflow-hidden border border-[#F0E3CC]">
      <div className="grid gap-[1.5px]" style={{ gridTemplateColumns: 'repeat(21, 1fr)' }}>
        {modules.map((m, i) => (
          <div
            key={i}
            className={`aspect-square rounded-[1px] ${m ? 'bg-[#44260F]' : 'bg-transparent'}`}
          />
        ))}
      </div>
      {/* Scan beam */}
      <div
        className="scan-beam absolute left-2 right-2 h-[2px] rounded-full"
        style={{ background: 'linear-gradient(to right, transparent, #92400E, transparent)' }}
      />
      <div className="absolute inset-0 rounded-2xl border-2 border-[#92400E]/20" />
    </div>
  );
}

/* ── Live order notification ──────────────────────────────────────── */
function OrderPing({ table, item, delay }: { table: string; item: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20, scale: 0.95 }}
      animate={{ opacity: [0, 1, 1, 0], x: [20, 0, 0, -10], scale: [0.95, 1, 1, 0.95] }}
      transition={{ duration: 3, delay, repeat: Infinity, repeatDelay: 6, ease: EASE }}
      className="flex items-center gap-2 bg-white/90 backdrop-blur-sm border border-[#F0E3CC] rounded-xl px-3 py-2 shadow-lg shadow-[#92400E]/5 text-xs font-satoshi"
    >
      <span className="w-2 h-2 rounded-full bg-[#15803D] shrink-0 animate-pulse" />
      <span className="text-[#44260F] font-semibold">Table {table}</span>
      <span className="text-[#6B4220]">→ {item}</span>
    </motion.div>
  );
}

export default function Hero() {
  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-paper">
      {/* Warm radial glows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[600px] opacity-40"
          style={{ background: 'radial-gradient(ellipse, #FBEAD7 0%, transparent 70%)' }} />
        <div className="absolute bottom-0 left-0 w-[500px] h-[400px] opacity-30"
          style={{ background: 'radial-gradient(ellipse, #FBEAD7 0%, transparent 70%)' }} />
        {/* Subtle grid */}
        <div className="absolute inset-0 opacity-[0.4]"
          style={{ backgroundImage: 'linear-gradient(#F0E3CC 1px,transparent 1px),linear-gradient(to right,#F0E3CC 1px,transparent 1px)', backgroundSize: '72px 72px' }} />
      </div>

      {/* Floating metric cards */}
      <div className="absolute inset-0 pointer-events-none hidden lg:block">
        {/* top-left */}
        <motion.div {...fadeUp(0.8)} className={`absolute top-[22%] left-[6%] ${METRICS[0].cls}`}>
          <div className="bg-white/80 backdrop-blur-md border border-[#F0E3CC] rounded-2xl px-4 py-3 text-center shadow-xl shadow-[#92400E]/5">
            <p className="text-2xl font-satoshi font-bold text-[#44260F]">{METRICS[0].value}</p>
            <p className="text-xs font-satoshi text-[#6B4220] mt-0.5">{METRICS[0].label}</p>
          </div>
        </motion.div>
        {/* top-right */}
        <motion.div {...fadeUp(1)} className={`absolute top-[18%] right-[6%] ${METRICS[1].cls}`}>
          <div className="bg-white/80 backdrop-blur-md border border-[#F0E3CC] rounded-2xl px-4 py-3 text-center shadow-xl shadow-[#92400E]/5">
            <p className="text-2xl font-satoshi font-bold text-[#44260F]">{METRICS[1].value}</p>
            <p className="text-xs font-satoshi text-[#6B4220] mt-0.5">{METRICS[1].label}</p>
          </div>
        </motion.div>
        {/* bottom-left */}
        <motion.div {...fadeUp(1.1)} className={`absolute bottom-[22%] left-[7%] ${METRICS[2].cls}`}>
          <div className="bg-white/80 backdrop-blur-md border border-[#F0E3CC] rounded-2xl px-4 py-3 text-center shadow-xl shadow-[#92400E]/5">
            <p className="text-2xl font-satoshi font-bold text-[#44260F]">{METRICS[2].value}</p>
            <p className="text-xs font-satoshi text-[#6B4220] mt-0.5">{METRICS[2].label}</p>
          </div>
        </motion.div>
        {/* bottom-right */}
        <motion.div {...fadeUp(1.2)} className={`absolute bottom-[20%] right-[6%] ${METRICS[3].cls}`}>
          <div className="bg-white/80 backdrop-blur-md border border-[#F0E3CC] rounded-2xl px-4 py-3 text-center shadow-xl shadow-[#92400E]/5">
            <p className="text-2xl font-satoshi font-bold text-[#44260F]">{METRICS[3].value}</p>
            <p className="text-xs font-satoshi text-[#6B4220] mt-0.5">{METRICS[3].label}</p>
          </div>
        </motion.div>
      </div>

      {/* Hero content */}
      <div className="relative z-10 flex flex-col items-center text-center px-5 max-w-5xl mx-auto pt-28 pb-20">

        {/* Eyebrow badge */}
        <motion.div {...fadeUp(0.1)}>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/60 backdrop-blur border border-[#F0E3CC] px-4 py-1.5 text-sm font-satoshi font-medium text-[#92400E] mb-8 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B45309] animate-pulse" />
            Built for Nepal cafés
          </span>
        </motion.div>

        {/* Headline */}
        <div className="overflow-hidden mb-2">
          <motion.h1
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.2 }}
            className="text-5xl sm:text-7xl md:text-8xl font-satoshi font-bold text-[#2A1A0E] leading-[1.02] tracking-[-0.03em]"
          >
            From QR Scan
          </motion.h1>
        </div>
        <div className="overflow-hidden mb-8">
          <motion.h1
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.35 }}
            className="text-5xl sm:text-7xl md:text-8xl font-satoshi font-bold leading-[1.02] tracking-[-0.03em]"
            style={{
              background: 'linear-gradient(135deg, #92400E 0%, #B45309 50%, #92400E 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
          >
            to Kitchen Sync
          </motion.h1>
        </div>

        {/* Subtext */}
        <motion.p {...fadeUp(0.55)} className="max-w-2xl text-base sm:text-lg text-[#6B4220] font-satoshi leading-relaxed mb-10">
          SwadSync gives your café QR ordering, loyalty rewards, table reservations, real-time kitchen display, staff POS, inventory, and analytics — all in one platform, ready in minutes.
        </motion.p>

        {/* CTA buttons */}
        <motion.div {...fadeUp(0.7)} className="flex flex-col sm:flex-row items-center gap-3 mb-6">
          <motion.a
            href="mailto:hello@swadsync.com?subject=SwadSync Demo Request"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#92400E] text-white font-satoshi font-semibold text-sm shadow-xl shadow-[#92400E]/20 hover:shadow-[#92400E]/40 transition-shadow"
          >
            <Coffee size={16} />
            Request a demo
          </motion.a>
          <motion.a
            href="#features"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-7 py-3.5 rounded-full bg-white border border-[#E0CBA3] text-[#44260F] font-satoshi font-semibold text-sm hover:bg-[#FBEAD7]/50 transition-colors shadow-sm"
          >
            See how it works
          </motion.a>
        </motion.div>

        {/* I'm at a café link */}
        <motion.div {...fadeUp(0.85)}>
          <Link
            href="/qr-gate"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#92400E]/30 text-[#92400E] font-satoshi font-semibold text-sm hover:bg-[#FBEAD7]/50 transition-all bg-white/50 backdrop-blur-sm"
          >
            <Scan size={15} />
            I&apos;m at a Café — Scan &amp; Order
          </Link>
        </motion.div>

        {/* Animated QR + notifications */}
        <motion.div
          {...fadeUp(1)}
          className="mt-16 flex flex-col sm:flex-row items-center gap-8"
        >
          <QRVisual />
          <div className="flex flex-col gap-3">
            {NOTIFS.map((n, i) => (
              <OrderPing key={i} table={n.table} item={n.item} delay={i * 2} />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
