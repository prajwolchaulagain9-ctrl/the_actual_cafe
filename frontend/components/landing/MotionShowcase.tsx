'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, BadgeCheck, BarChart3, ChevronRight, Palette, QrCode, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/shared';

const EASE = [0.16, 1, 0.3, 1] as const;

const HIGHLIGHTS = [
  { icon: QrCode, title: 'QR first', text: 'Guests scan, order, and track with a mobile flow.' },
  { icon: BarChart3, title: 'Operational clarity', text: 'Owners see revenue, peak hours, staff, and orders.' },
  { icon: Palette, title: 'Brand control', text: 'Custom customer UI and cafe identity stay consistent.' },
];

const PREVIEW_POINTS = [
  'Single public entry point for request, pricing, and feature discovery',
  'Proof cards and product screenshots instead of a video-heavy promo block',
  'Faster scan path for in-cafe guests who already want to order',
];

const STATS = [
  { value: '14 days', label: 'Growth trial' },
  { value: '5 portals', label: 'Customer, owner, admin, staff, platform' },
  { value: 'QR first', label: 'Scan, order, track' },
  { value: 'Business', label: 'Custom customer UI' },
];

function fadeUp(delay = 0) {
  return {
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, ease: EASE, delay },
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
      <div className="absolute inset-0 rounded-2xl border-2 border-[#92400E]/30" />
    </div>
  );
}

export default function MotionShowcase() {
  const reduceMotion = useReducedMotion();

  return (
    <section className="relative mx-auto w-full max-w-7xl px-5 md:px-10 py-24 md:py-28">
      <motion.div
        {...fadeUp(0.1)}
        animate={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -4, 0] }}
        transition={reduceMotion ? undefined : { duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="rounded-[2rem] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(251,241,223,0.96))] p-5 md:p-6 shadow-[0_40px_120px_rgba(68,38,15,0.16)]"
      >
        <div className="grid gap-5 lg:grid-cols-[1.02fr_0.98fr]">
          <div className="rounded-[1.6rem] border border-[#F0E3CC] bg-[#FFF9F0] p-5 md:p-6">
            <div className="flex items-center justify-between gap-3">
              <BrandLogo size="sm" showText={false} compact />
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-saffron">Landing refresh</p>
                <p className="text-xs text-ink-soft">Cleaner media hierarchy</p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="rounded-2xl border border-white bg-white p-4 shadow-sm">
                    <Icon size={18} className="text-saffron" />
                    <p className="mt-3 text-sm font-semibold text-ink">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">{item.text}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl border border-[#F0E3CC] bg-white p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#92400E]">What changed</p>
              <div className="mt-3 space-y-2.5">
                {PREVIEW_POINTS.map((point) => (
                  <div key={point} className="flex items-start gap-2.5 text-sm text-[#6B4220]">
                    <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex min-h-[460px] flex-col gap-4 rounded-[1.6rem] border border-white/60 bg-[linear-gradient(180deg,rgba(68,38,15,0.94),rgba(44,20,6,0.98))] p-5 md:p-6 text-white shadow-xl shadow-black/10">
            <motion.div {...fadeUp(0.2)} className="rounded-[1.4rem] border border-white/15 bg-white/8 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-white/85">
                  <ShieldCheck className="h-4 w-4" /> Production story
                </div>
                <div className="text-xs text-white/60">No autoplay video</div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                The landing now leans on concise proof, a QR visual, and operational signals instead of multiple marketing videos.
              </p>
            </motion.div>

            <motion.div {...fadeUp(0.3)} className="rounded-[1.4rem] border border-white/15 bg-white/8 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-saffron">Public path</p>
                  <h3 className="mt-1 text-lg font-bold text-white">Request, scan, operate</h3>
                </div>
                <ArrowUpRight className="h-4 w-4 text-white/70" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <QRVisual />
                <div className="flex flex-col gap-3">
                  {STATS.map((item) => (
                    <div key={item.label} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                      <p className="text-sm font-bold text-white">{item.value}</p>
                      <p className="text-[11px] text-white/70">{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>

            <div className="rounded-[1.4rem] border border-white/15 bg-black/20 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">
                <ChevronRight className="h-4 w-4" /> Request cafe flow
              </div>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                The request flow is separate from customer QR ordering. Public visitors use the marketing pages and the cafe request form, while cafe guests use QR entry and the customer app.
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
