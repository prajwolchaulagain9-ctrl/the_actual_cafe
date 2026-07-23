'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Banknote, Smartphone, Languages, MapPin, Wifi, HeartHandshake } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const ITEMS = [
  {
    icon: Banknote,
    title: 'NPR pricing, no conversion',
    description: 'Everything in Nepali Rupees. No USD conversion, no hidden forex fees.',
  },
  {
    icon: Smartphone,
    title: 'eSewa & Khalti ready',
    description: 'Accept local digital wallets your customers already use every day.',
  },
  {
    icon: Languages,
    title: 'Nepali & English menus',
    description: 'Display your menu in Nepali, English, or both — switch per customer.',
  },
  {
    icon: MapPin,
    title: 'Kathmandu to Pokhara',
    description: 'Used by cafes across Nepal, from Thamel to Lakeside.',
  },
  {
    icon: Wifi,
    title: 'Works on slow connections',
    description: 'Optimised for Nepal\'s network conditions — fast even on 3G.',
  },
  {
    icon: HeartHandshake,
    title: 'Local support team',
    description: 'Support in Nepali and English, during Nepal business hours.',
  },
];

export default function BuiltForNepal() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section ref={ref} className="py-24 md:py-32 bg-white">
      <div className="max-w-6xl mx-auto px-5 md:px-10">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-start">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-saffron/10 border border-saffron/20 text-saffron text-xs font-semibold mb-6">
              <MapPin size={12} />
              Made for Nepal
            </span>
            <h2 className="font-fraunces text-3xl md:text-4xl lg:text-5xl font-bold text-ink tracking-tight leading-[1.1]">
              Built for cafes<br />in Nepal
            </h2>
            <p className="mt-5 text-ink-soft text-base md:text-lg leading-relaxed max-w-md">
              Not a generic SaaS product adapted for Nepal — built here, for here. Every detail reflects how Nepali cafes actually operate.
            </p>
            <p className="mt-4 text-ink-soft text-base leading-relaxed max-w-md">
              <span className="font-semibold text-ink">स्वाद लिङ्क</span> — connecting your cafe to every customer who walks through the door.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {ITEMS.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.5, delay: i * 0.07, ease: EASE }}
                className="p-4 rounded-xl border border-border bg-paper"
              >
                <div className="w-8 h-8 rounded-lg bg-saffron/10 flex items-center justify-center mb-3">
                  <item.icon size={16} className="text-saffron" />
                </div>
                <h3 className="font-semibold text-ink text-sm mb-1">{item.title}</h3>
                <p className="text-ink-soft text-xs leading-relaxed">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
