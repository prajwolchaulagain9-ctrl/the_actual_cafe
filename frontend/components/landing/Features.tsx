'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { QrCode, ChefHat, Users, BarChart3, UserCircle, GitBranch } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const FEATURES = [
  {
    icon: QrCode,
    title: 'QR Ordering',
    description: 'Guests scan, browse, and order from their table. No app download needed.',
    color: 'text-saffron',
    bg: 'bg-saffron/8',
  },
  {
    icon: ChefHat,
    title: 'Kitchen Display',
    description: 'Orders flow to the kitchen instantly. Staff mark items as cooking or ready.',
    color: 'text-forest',
    bg: 'bg-forest/8',
  },
  {
    icon: Users,
    title: 'Staff Management',
    description: 'Assign roles, track shifts, and manage POS access for your entire team.',
    color: 'text-turmeric',
    bg: 'bg-turmeric/8',
  },
  {
    icon: BarChart3,
    title: 'Analytics & Reports',
    description: 'Revenue, popular items, peak hours — all in real-time dashboards.',
    color: 'text-crimson',
    bg: 'bg-crimson/8',
  },
  {
    icon: UserCircle,
    title: 'Customer Accounts',
    description: 'Loyalty points, order history, and favorites — customers keep coming back.',
    color: 'text-forest',
    bg: 'bg-forest/8',
  },
  {
    icon: GitBranch,
    title: 'Multi-Branch',
    description: 'Manage multiple locations from one dashboard with branch-level controls.',
    color: 'text-saffron',
    bg: 'bg-saffron/8',
  },
];

export default function Features() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section ref={ref} id="features" className="py-24 md:py-32 bg-paper">
      <div className="max-w-6xl mx-auto px-5 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-center mb-16"
        >
          <h2 className="font-fraunces text-3xl md:text-4xl lg:text-5xl font-bold text-ink tracking-tight">
            Everything your cafe needs
          </h2>
          <p className="mt-4 text-ink-soft text-base md:text-lg max-w-2xl mx-auto">
            From the moment a guest scans their table QR to end-of-day reports — one platform handles it all.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {FEATURES.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.08, ease: EASE }}
              className="group p-6 rounded-2xl border border-border bg-white hover:border-border-strong hover:shadow-card transition-all duration-200"
            >
              <div className={`w-10 h-10 rounded-xl ${feature.bg} flex items-center justify-center mb-4`}>
                <feature.icon size={20} className={feature.color} />
              </div>
              <h3 className="font-semibold text-ink text-base mb-1.5">{feature.title}</h3>
              <p className="text-ink-soft text-sm leading-relaxed">{feature.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
