'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { ArrowRight, QrCode, BarChart3, Users, Clock, ChefHat, ShieldCheck, Zap } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-paper pt-28 pb-16 md:pt-36 md:pb-24">
      {/* Subtle gradient accent */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-saffron/5 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/3 pointer-events-none" />

      <div className="max-w-6xl mx-auto px-5 md:px-10">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left — Copy */}
          <div className="max-w-xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-saffron/10 border border-saffron/20 text-saffron text-xs font-semibold mb-6">
                <ShieldCheck size={13} />
                Built for Nepal&apos;s cafes
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
              className="font-fraunces text-4xl sm:text-5xl lg:text-[56px] font-bold text-ink leading-[1.1] tracking-tight"
            >
              Run your entire cafe from one screen
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2, ease: EASE }}
              className="mt-5 text-ink-soft text-lg leading-relaxed max-w-md"
            >
              QR ordering, kitchen display, staff management, and real-time analytics — all connected. Set up in minutes, not weeks.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.3, ease: EASE }}
              className="mt-8 flex flex-wrap gap-3"
            >
              <Link
                href="/request-cafe"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-saffron text-white font-semibold text-sm hover:bg-saffron-dark transition-colors shadow-md shadow-saffron/20"
              >
                Start free trial
                <ArrowRight size={15} />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-border-strong text-ink font-semibold text-sm hover:bg-paper-dark transition-colors"
              >
                See how it works
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.5, ease: EASE }}
              className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-soft font-medium"
            >
              <span className="flex items-center gap-1.5">
                <Clock size={13} className="text-forest" />
                14-day free trial
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-forest" />
                No credit card required
              </span>
              <span className="flex items-center gap-1.5">
                <Zap size={13} className="text-forest" />
                Setup in 5 minutes
              </span>
            </motion.div>
          </div>

          {/* Right — Visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2, ease: EASE }}
            className="relative hidden lg:block"
          >
            <div className="relative rounded-2xl border border-border bg-white shadow-elevated p-6">
              {/* Mock dashboard header */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-xs text-ink-soft font-medium">Today&apos;s Overview</p>
                  <p className="font-fraunces text-2xl font-bold text-ink mt-0.5">Rs 47,850</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-forest/10 text-forest text-xs font-bold">+12% ↑</span>
              </div>

              {/* Stat cards */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                {[
                  { label: 'Orders', value: '64', icon: QrCode, color: 'text-saffron' },
                  { label: 'Customers', value: '38', icon: Users, color: 'text-forest' },
                  { label: 'Avg. ticket', value: 'Rs 748', icon: BarChart3, color: 'text-turmeric' },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl bg-paper p-3">
                    <stat.icon size={14} className={`${stat.color} mb-1.5`} />
                    <p className="text-lg font-bold text-ink leading-tight">{stat.value}</p>
                    <p className="text-[11px] text-ink-soft mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Live orders preview */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-soft uppercase tracking-wider mb-2">Live Orders</p>
                {[
                  { table: 'Table 3', items: 'Cappuccino, Croissant', status: 'Preparing', statusColor: 'bg-saffron/15 text-saffron' },
                  { table: 'Table 7', items: 'Espresso, Momo Plate', status: 'Ready', statusColor: 'bg-forest/15 text-forest' },
                  { table: 'Table 1', items: 'Latte, Cheesecake', status: 'New', statusColor: 'bg-turmeric/15 text-turmeric' },
                ].map((order) => (
                  <div key={order.table} className="flex items-center justify-between py-2 px-3 rounded-lg bg-paper">
                    <div className="flex items-center gap-3">
                      <ChefHat size={13} className="text-ink-soft" />
                      <div>
                        <p className="text-sm font-medium text-ink">{order.table}</p>
                        <p className="text-[11px] text-ink-soft">{order.items}</p>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${order.statusColor}`}>
                      {order.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Floating accent */}
            <div className="absolute -top-3 -right-3 w-20 h-20 bg-saffron/10 rounded-full blur-xl" />
            <div className="absolute -bottom-4 -left-4 w-16 h-16 bg-forest/10 rounded-full blur-xl" />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
