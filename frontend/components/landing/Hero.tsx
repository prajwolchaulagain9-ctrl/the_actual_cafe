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
    <div className="relative w-32 h-32 bg-white/90 backdrop-blur-sm rounded-2xl p-2.5 shadow-2xl shadow-black/30 overflow-hidden border border-white/30">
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
      <div className="absolute inset-0 rounded-2xl border-2 border-[#92400E]/30" />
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
      className="flex items-center gap-2 bg-white/90 backdrop-blur-sm border border-white/30 rounded-xl px-3 py-2 shadow-xl shadow-black/20 text-xs font-jakarta"
    >
      <span className="w-2 h-2 rounded-full bg-[#15803D] shrink-0 animate-pulse" />
      <span className="text-[#44260F] font-semibold">Table {table}</span>
      <span className="text-[#6B4220]">→ {item}</span>
    </motion.div>
  );
}

export default function Hero() {
  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden">
      {/* Full-viewport cafe hero image background */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1920&q=80')`,
        }}
      />

      {/* Warm gradient overlay: from-ink/80 to-ink/60 */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(135deg, rgba(68,38,15,0.85) 0%, rgba(68,38,15,0.65) 60%, rgba(44,20,6,0.80) 100%)',
        }}
      />

      {/* Subtle warm vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 40%, rgba(44,20,6,0.4) 100%)',
        }}
      />

      {/* Floating metric cards — desktop only */}
      <div className="absolute inset-0 pointer-events-none hidden lg:block">
        {/* top-left */}
        <motion.div {...fadeUp(0.8)} className={`absolute top-[22%] left-[6%] ${METRICS[0].cls}`}>
          <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 text-center shadow-xl shadow-black/20">
            <p className="text-2xl font-jakarta font-bold text-white">{METRICS[0].value}</p>
            <p className="text-xs font-jakarta text-white/70 mt-0.5">{METRICS[0].label}</p>
          </div>
        </motion.div>
        {/* top-right */}
        <motion.div {...fadeUp(1)} className={`absolute top-[18%] right-[6%] ${METRICS[1].cls}`}>
          <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 text-center shadow-xl shadow-black/20">
            <p className="text-2xl font-jakarta font-bold text-white">{METRICS[1].value}</p>
            <p className="text-xs font-jakarta text-white/70 mt-0.5">{METRICS[1].label}</p>
          </div>
        </motion.div>
        {/* bottom-left */}
        <motion.div {...fadeUp(1.1)} className={`absolute bottom-[22%] left-[7%] ${METRICS[2].cls}`}>
          <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 text-center shadow-xl shadow-black/20">
            <p className="text-2xl font-jakarta font-bold text-white">{METRICS[2].value}</p>
            <p className="text-xs font-jakarta text-white/70 mt-0.5">{METRICS[2].label}</p>
          </div>
        </motion.div>
        {/* bottom-right */}
        <motion.div {...fadeUp(1.2)} className={`absolute bottom-[20%] right-[6%] ${METRICS[3].cls}`}>
          <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 text-center shadow-xl shadow-black/20">
            <p className="text-2xl font-jakarta font-bold text-white">{METRICS[3].value}</p>
            <p className="text-xs font-jakarta text-white/70 mt-0.5">{METRICS[3].label}</p>
          </div>
        </motion.div>
      </div>

      {/* Hero content */}
      <div className="relative z-10 flex flex-col items-center text-center px-5 max-w-5xl mx-auto pt-28 pb-20">

        {/* Eyebrow badge */}
        <motion.div {...fadeUp(0.1)}>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur border border-white/20 px-4 py-1.5 text-sm font-jakarta font-medium text-white/90 mb-8 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B45309] animate-pulse" />
            Built for Nepal cafés
          </span>
        </motion.div>

        {/* Headline — "Swad Link" in font-fraunces text-6xl md:text-8xl */}
        <div className="overflow-hidden mb-3">
          <motion.h1
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.2 }}
            className="text-6xl sm:text-7xl md:text-8xl font-fraunces font-bold text-white leading-[1.0] tracking-[-0.02em]"
          >
            Swad Link
          </motion.h1>
        </div>

        {/* Subheadline */}
        <div className="overflow-hidden mb-8">
          <motion.p
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.35 }}
            className="text-xl md:text-2xl font-jakarta text-white/80 leading-relaxed"
          >
            From QR Scan to Kitchen Sync — all in one platform
          </motion.p>
        </div>

        {/* Subtext */}
        <motion.p {...fadeUp(0.55)} className="max-w-2xl text-base sm:text-lg text-white/65 font-jakarta leading-relaxed mb-10">
          Swad Link gives your café QR ordering, loyalty rewards, real-time kitchen display, staff POS, cashier, inventory, and analytics — all in one platform, ready in minutes.
        </motion.p>

        {/* CTA buttons */}
        <motion.div {...fadeUp(0.7)} className="flex flex-col sm:flex-row items-center gap-3 mb-6">
          <motion.a
            href="/request-cafe"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 bg-[#92400E] hover:bg-[#78350F] text-white rounded-2xl px-8 py-4 font-jakarta font-semibold text-lg shadow-2xl shadow-[#92400E]/40 transition-colors"
          >
            <Coffee size={18} />
            Request a Cafe
          </motion.a>
          <motion.a
            href="#how-it-works"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 border border-white/40 text-white rounded-2xl px-8 py-4 font-jakarta font-semibold text-lg hover:bg-white/10 backdrop-blur-sm transition-colors"
          >
            See How It Works
          </motion.a>
        </motion.div>

        {/* I'm at a café link */}
        <motion.div {...fadeUp(0.85)}>
          <Link
            href="/qr-gate"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-white/25 text-white/80 font-jakarta font-semibold text-sm hover:bg-white/10 transition-all backdrop-blur-sm"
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

      {/* Bottom fade to paper */}
      <div
        className="absolute bottom-0 left-0 right-0 h-24 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, transparent, #FFFBF3)' }}
      />
    </section>
  );
}
