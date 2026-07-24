'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Banknote, Smartphone, Languages, MapPin, Wifi, HeartHandshake, ArrowRight } from 'lucide-react';
import Link from 'next/link';

const EASE = [0.16, 1, 0.3, 1] as const;

const ITEMS = [
  {
    icon: Banknote,
    title: 'NPR — no conversion',
    description: 'Everything priced in Nepali Rupees. No USD conversion, no hidden forex fees.',
    color: 'text-[#15803D]',
    bg: 'bg-[#F0FDF4]',
  },
  {
    icon: Smartphone,
    title: 'eSewa & Khalti ready',
    description: 'Accept the digital wallets your customers already have on their phones.',
    color: 'text-[#92400E]',
    bg: 'bg-[#FEF0D8]',
  },
  {
    icon: Languages,
    title: 'Nepali & English menus',
    description: 'Display your menu in Nepali, English, or both. Customers switch per session.',
    color: 'text-[#1D4ED8]',
    bg: 'bg-[#EFF6FF]',
  },
  {
    icon: MapPin,
    title: 'Kathmandu to Pokhara',
    description: 'Used by cafés across Nepal — from Thamel coffee shops to Lakeside rooftops.',
    color: 'text-[#BE185D]',
    bg: 'bg-[#FDF2F8]',
  },
  {
    icon: Wifi,
    title: 'Works on slow connections',
    description: 'Optimised for Nepal\'s network conditions — fast even on 3G and poor signal.',
    color: 'text-[#0369A1]',
    bg: 'bg-[#F0F9FF]',
  },
  {
    icon: HeartHandshake,
    title: 'Local support team',
    description: 'Support in Nepali and English, during Nepal business hours. Real people.',
    color: 'text-[#7C3AED]',
    bg: 'bg-[#F5F3FF]',
  },
];

export default function BuiltForNepal() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <section ref={ref} className="py-24 md:py-32 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 items-center">

          {/* Left — copy */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={inView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.7, ease: EASE }}
          >
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#92400E]/8 border border-[#92400E]/15 text-[#92400E] text-xs font-semibold mb-6">
              <MapPin size={12} />
              Made for Nepal
            </span>

            <h2 className="font-fraunces text-3xl md:text-4xl lg:text-5xl font-bold text-[#1C0F05] tracking-tight leading-[1.1]">
              Built for cafés<br />
              <span className="text-[#92400E]">in Nepal.</span>
            </h2>

            <p className="mt-6 text-[#6B4220] text-base md:text-lg leading-relaxed max-w-md">
              Not a generic SaaS product retrofitted for Nepal — built here, for here. Every detail
              reflects how Nepali cafés actually operate.
            </p>

            <p className="mt-4 text-[#6B4220] text-base leading-relaxed max-w-md">
              <span className="font-semibold text-[#1C0F05]">स्वाद लिङ्क</span> — connecting your café
              to every customer who walks through your door.
            </p>

            <Link
              href="/request-cafe"
              className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#92400E] text-white text-sm font-semibold hover:bg-[#7A3508] transition-all duration-200 shadow-md shadow-[#92400E]/20 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#92400E]/25"
            >
              Request your café account
              <ArrowRight size={14} />
            </Link>
          </motion.div>

          {/* Right — grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ITEMS.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.5, delay: i * 0.07, ease: EASE }}
                className="p-5 rounded-2xl border border-[#F0E3CC] bg-[#FFFBF3] hover:border-[#D4A574] hover:shadow-sm transition-all duration-200"
              >
                <div className={`w-9 h-9 rounded-xl ${item.bg} flex items-center justify-center mb-3`}>
                  <item.icon size={16} className={item.color} />
                </div>
                <h3 className="font-semibold text-[#1C0F05] text-sm mb-1">{item.title}</h3>
                <p className="text-[#6B4220] text-xs leading-relaxed">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
