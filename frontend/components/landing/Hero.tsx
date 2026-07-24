'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { ArrowRight, QrCode, BarChart3, Users, Clock, ChefHat, ShieldCheck, Zap, Star } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const STATS = [
  { value: '3 min', label: 'avg. setup time' },
  { value: '100%', label: 'web-based, no app' },
  { value: 'NPR', label: 'native pricing' },
];

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#FFFBF3] pt-24 pb-0 md:pt-32">
      {/* Background decorations */}
      <div className="absolute top-0 right-0 w-[700px] h-[700px] bg-[#92400E]/4 rounded-full blur-[140px] -translate-y-1/3 translate-x-1/4 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-[#B45309]/3 rounded-full blur-[100px] pointer-events-none" />

      {/* Subtle dot grid */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.025]"
        style={{ backgroundImage: 'radial-gradient(circle, #92400E 1px, transparent 1px)', backgroundSize: '28px 28px' }}
      />

      <div className="max-w-7xl mx-auto px-5 md:px-10">
        {/* Top badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="flex justify-center mb-8"
        >
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#92400E]/8 border border-[#92400E]/15 text-[#92400E] text-xs font-semibold">
            <ShieldCheck size={13} />
            Built exclusively for Nepal&apos;s cafés
            <span className="flex gap-0.5 ml-1">
              {[...Array(5)].map((_, i) => <Star key={i} size={10} fill="currentColor" />)}
            </span>
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.08, ease: EASE }}
          className="text-center font-fraunces text-4xl sm:text-5xl lg:text-[64px] xl:text-[72px] font-bold text-[#1C0F05] leading-[1.08] tracking-tight max-w-4xl mx-auto"
        >
          Run your entire café<br />
          <span className="text-[#92400E]">from one screen.</span>
        </motion.h1>

        {/* Subheadline */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.16, ease: EASE }}
          className="mt-6 text-center text-[#6B4220] text-lg md:text-xl leading-relaxed max-w-2xl mx-auto"
        >
          QR ordering, kitchen display, staff management, and real-time analytics — all connected.
          Set up in minutes. No app download required.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.24, ease: EASE }}
          className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3"
        >
          <Link
            href="/request-cafe"
            id="hero-cta-primary"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[#92400E] text-white font-semibold text-base hover:bg-[#7A3508] transition-all duration-200 shadow-lg shadow-[#92400E]/25 hover:shadow-xl hover:shadow-[#92400E]/30 hover:-translate-y-0.5 w-full sm:w-auto justify-center"
          >
            Request Café Account
            <ArrowRight size={16} />
          </Link>
          <Link
            href="/how-it-works"
            id="hero-cta-secondary"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-full border-2 border-[#D4A574] text-[#44260F] font-semibold text-base hover:bg-[#FEF0D8] transition-all duration-200 w-full sm:w-auto justify-center"
          >
            See how it works
          </Link>
        </motion.div>

        {/* Trust pills */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.38, ease: EASE }}
          className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#8A5C2E] font-medium"
        >
          <span className="flex items-center gap-1.5">
            <Clock size={12} className="text-[#16A34A]" />
            Setup in under 5 minutes
          </span>
          <span className="w-1 h-1 rounded-full bg-[#D4A574] hidden sm:block" />
          <span className="flex items-center gap-1.5">
            <ShieldCheck size={12} className="text-[#16A34A]" />
            No credit card needed
          </span>
          <span className="w-1 h-1 rounded-full bg-[#D4A574] hidden sm:block" />
          <span className="flex items-center gap-1.5">
            <Zap size={12} className="text-[#16A34A]" />
            Works on any device
          </span>
        </motion.div>

        {/* Stats bar */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.44, ease: EASE }}
          className="mt-14 grid grid-cols-3 gap-0 max-w-lg mx-auto border border-[#E8D5B7] rounded-2xl bg-white/60 backdrop-blur-sm overflow-hidden"
        >
          {STATS.map((s, i) => (
            <div
              key={s.label}
              className={`flex flex-col items-center py-4 px-3 ${i < STATS.length - 1 ? 'border-r border-[#E8D5B7]' : ''}`}
            >
              <span className="font-fraunces text-xl md:text-2xl font-bold text-[#92400E]">{s.value}</span>
              <span className="text-[10px] text-[#8A5C2E] text-center mt-0.5 leading-tight">{s.label}</span>
            </div>
          ))}
        </motion.div>

        {/* Dashboard mockup */}
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.3, ease: EASE }}
          className="mt-14 relative max-w-4xl mx-auto"
        >
          {/* Glow under the card */}
          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-3/4 h-16 bg-[#92400E]/15 blur-2xl rounded-full" />

          <div className="relative rounded-t-2xl border border-[#E8D5B7] bg-white shadow-2xl shadow-[#44260F]/10 overflow-hidden">
            {/* Browser chrome */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#F0E3CC] bg-[#FDFAF5]">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
                <div className="w-3 h-3 rounded-full bg-[#27C93F]" />
                <div className="w-3 h-3 rounded-full bg-[#FF6159]" />
              </div>
              <div className="flex-1 mx-4 bg-[#F0E3CC]/60 rounded-md px-3 py-1 text-[10px] text-[#8A5C2E] font-medium">
                dashboard.swadlink.com
              </div>
            </div>

            {/* Dashboard content */}
            <div className="p-5 md:p-6 bg-[#FDFAF5]">
              {/* Header row */}
              <div className="flex items-center justify-between mb-5">
                <div>
                  <p className="text-xs text-[#8A5C2E] font-medium">Today&apos;s Overview</p>
                  <p className="font-fraunces text-2xl font-bold text-[#1C0F05] mt-0.5">Rs 47,850</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-bold">+12% ↑</span>
                  <div className="w-8 h-8 rounded-lg bg-[#92400E]/10 flex items-center justify-center">
                    <BarChart3 size={15} className="text-[#92400E]" />
                  </div>
                </div>
              </div>

              {/* Stat cards */}
              <div className="grid grid-cols-3 gap-3 mb-5">
                {[
                  { label: 'Orders', value: '64', icon: QrCode, color: 'text-[#92400E]', bg: 'bg-[#FEF0D8]' },
                  { label: 'Customers', value: '38', icon: Users, color: 'text-[#15803D]', bg: 'bg-[#DCFCE7]' },
                  { label: 'Avg. ticket', value: 'Rs 748', icon: BarChart3, color: 'text-[#1D4ED8]', bg: 'bg-[#EFF6FF]' },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl bg-white border border-[#F0E3CC] p-3">
                    <div className={`w-7 h-7 rounded-lg ${stat.bg} flex items-center justify-center mb-2`}>
                      <stat.icon size={13} className={stat.color} />
                    </div>
                    <p className="text-lg font-bold text-[#1C0F05] leading-tight">{stat.value}</p>
                    <p className="text-[10px] text-[#8A5C2E] mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Live orders */}
              <div>
                <p className="text-[10px] font-semibold text-[#8A5C2E] uppercase tracking-wider mb-2">Live Orders</p>
                <div className="space-y-1.5">
                  {[
                    { table: 'Table 3', items: 'Cappuccino, Croissant', status: 'Preparing', statusClass: 'bg-[#FEF0D8] text-[#92400E]' },
                    { table: 'Table 7', items: 'Espresso, Momo Plate', status: 'Ready ✓', statusClass: 'bg-[#DCFCE7] text-[#15803D]' },
                    { table: 'Table 1', items: 'Latte, Cheesecake', status: 'New', statusClass: 'bg-[#EFF6FF] text-[#1D4ED8]' },
                  ].map((order) => (
                    <div key={order.table} className="flex items-center justify-between py-2.5 px-3 rounded-xl bg-white border border-[#F0E3CC]">
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded-lg bg-[#FEF0D8] flex items-center justify-center shrink-0">
                          <ChefHat size={12} className="text-[#92400E]" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#1C0F05]">{order.table}</p>
                          <p className="text-[11px] text-[#8A5C2E]">{order.items}</p>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${order.statusClass}`}>
                        {order.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
