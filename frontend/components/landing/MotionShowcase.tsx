'use client';

import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, CheckCircle2, PlayCircle } from 'lucide-react';
import { BarChart3, Palette, QrCode } from 'lucide-react';
import { BrandLogo } from '@/components/shared';

const HERO_VIDEO = 'https://videos.pexels.com/video-files/31264406/13351827_2160_3840_25fps.mp4';
const HERO_POSTER = 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&q=80&auto=format&fit=crop';

const GALLERY = [
  {
    src: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&q=80&auto=format&fit=crop',
    title: 'Menu pages that feel branded on mobile',
    note: 'Large-format food and drink presentation for customer browsing.',
  },
  {
    src: 'https://images.unsplash.com/photo-1504754524776-8f4f37790ca0?w=1200&q=80&auto=format&fit=crop',
    title: 'Hero media with sharper product framing',
    note: 'Used to position the platform as a real cafe workflow, not a generic SaaS shell.',
  },
  {
    src: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&q=80&auto=format&fit=crop',
    title: 'Operational atmosphere without visual noise',
    note: 'Balanced photography supports the story instead of dominating it.',
  },
];

const STATUS_CHIPS = [
  { icon: QrCode, title: 'QR service', text: 'Scan, browse, order, track' },
  { icon: BarChart3, title: 'Owner reporting', text: 'Revenue, queue, peak hours' },
  { icon: Palette, title: 'Theme control', text: 'Branded menu and checkout' },
];

const PREVIEW_POINTS = [
  'Single public entry point for request, pricing, and feature discovery',
  'Clear video block paired with structured proof cards instead of floating demo art',
  'Faster scan path for in-cafe guests who already want to order',
];

const fadeIn = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.75, ease: [0.16, 1, 0.3, 1] as const, delay },
});

export default function MotionShowcase() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="relative mx-auto w-full max-w-[720px]" style={{ perspective: 1600 }}>
      <motion.div
        {...fadeIn(0.15)}
        animate={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -4, 0] }}
        transition={reduceMotion ? undefined : { duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="relative overflow-hidden rounded-[2rem] border border-white/70 bg-white/85 p-4 shadow-[0_40px_120px_rgba(68,38,15,0.24)] backdrop-blur-2xl"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(146,64,14,0.16),transparent_38%),radial-gradient(circle_at_bottom_left,rgba(21,128,61,0.12),transparent_34%)]" />
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-80" />

        <div className="relative grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="overflow-hidden rounded-[1.6rem] border border-white/50 bg-[#1D1209] shadow-2xl shadow-black/20">
            <div className="relative min-h-[470px]">
              <video
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                poster={HERO_POSTER}
                className="absolute inset-0 h-full w-full object-cover"
              >
                <source src={HERO_VIDEO} type="video/mp4" />
              </video>
              <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(17,11,7,0.10)_0%,rgba(17,11,7,0.42)_45%,rgba(17,11,7,0.88)_100%)]" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.14),transparent_28%),radial-gradient(circle_at_bottom_left,rgba(255,215,160,0.12),transparent_28%)]" />

              <div className="absolute left-4 right-4 top-4 flex items-start justify-between gap-3">
                <div className="rounded-2xl border border-white/20 bg-black/25 px-4 py-3 text-white backdrop-blur-md">
                  <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/85">
                    <PlayCircle className="h-4 w-4" /> Platform preview
                  </div>
                  <p className="max-w-[14rem] text-sm leading-relaxed text-white/80">
                    A tighter hero reel that frames service, speed, and in-cafe usage.
                  </p>
                </div>
                <div className="rounded-full border border-white/20 bg-black/20 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/90 backdrop-blur-md">
                  Live product story
                </div>
              </div>

              <div className="absolute left-4 right-4 bottom-4 grid gap-2.5 sm:grid-cols-3">
                {STATUS_CHIPS.map((chip) => {
                  const Icon = chip.icon;
                  return (
                    <div key={chip.title} className="rounded-2xl border border-white/15 bg-black/30 p-3 text-white backdrop-blur-md">
                      <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/85">
                        <Icon className="h-4 w-4" />
                        {chip.title}
                      </div>
                      <p className="text-[11px] leading-relaxed text-white/70">{chip.text}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex min-h-[470px] flex-col gap-4 rounded-[1.6rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.86),rgba(251,241,223,0.94))] p-4 shadow-xl shadow-black/10">
            <motion.div
              {...fadeIn(0.22)}
              className="rounded-[1.4rem] border border-white/80 bg-white/90 p-4 shadow-lg shadow-black/5"
            >
              <div className="flex items-center justify-between gap-3">
                <BrandLogo size="sm" showText={false} compact />
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-saffron">Landing refresh</p>
                  <p className="text-xs text-ink-soft">Cleaner media hierarchy</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#6B4220]">
                The right column now behaves like a proof rail: concise product framing, curated stills, and concrete deployment benefits.
              </p>
            </motion.div>

            <div className="grid gap-3">
              {GALLERY.map((card, index) => (
                <motion.article
                  key={card.title}
                  initial={{ opacity: 0, y: 18 }}
                  animate={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -3, 0] }}
                  transition={reduceMotion ? { duration: 0.4, delay: 0.1 + index * 0.08 } : { duration: 6 + index * 0.4, repeat: Infinity, ease: 'easeInOut', delay: 0.2 + index * 0.08 }}
                  className="overflow-hidden rounded-[1.35rem] border border-white/75 bg-white shadow-lg shadow-black/8"
                >
                  <div className="grid min-h-[116px] grid-cols-[110px_1fr]">
                    <div className="relative">
                      <Image src={card.src} alt={card.title} fill className="object-cover" sizes="110px" />
                    </div>
                    <div className="flex flex-col justify-center p-4">
                      <div className="mb-2 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#92400E]">
                        <ArrowUpRight className="h-3.5 w-3.5" /> Production detail
                      </div>
                      <p className="text-sm font-semibold leading-tight text-[#111111]">{card.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#6B4220]">{card.note}</p>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>

            <div className="rounded-[1.35rem] border border-[#F0E3CC] bg-[#FFF9F0] p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#92400E]">What changed</p>
              <div className="mt-3 space-y-2.5">
                {PREVIEW_POINTS.map((point) => (
                  <div key={point} className="flex items-start gap-2.5 text-sm text-[#6B4220]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

