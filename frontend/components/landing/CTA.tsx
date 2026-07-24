'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock, ShieldCheck, Zap, MessageSquare } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const TRUST = [
  { icon: Clock, text: 'Account ready within 24 hours' },
  { icon: ShieldCheck, text: 'No credit card required' },
  { icon: Zap, text: 'Go live in under a day' },
  { icon: MessageSquare, text: 'Support in Nepali & English' },
];

export default function CTA() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <section ref={ref} className="py-24 md:py-32 bg-[#FDFAF5] relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#92400E]/5 rounded-full blur-[100px]" />
      </div>

      {/* Dot grid */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{ backgroundImage: 'radial-gradient(circle, #92400E 1px, transparent 1px)', backgroundSize: '24px 24px' }}
      />

      <div className="relative max-w-4xl mx-auto px-5 md:px-10 text-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <span className="inline-block px-4 py-2 rounded-full bg-[#92400E]/10 border border-[#92400E]/20 text-[#92400E] text-xs font-semibold mb-7">
            Ready to get started?
          </span>

          <h2 className="font-fraunces text-3xl sm:text-4xl md:text-5xl lg:text-[56px] font-bold text-[#1C0F05] leading-[1.1] tracking-tight">
            Bring your café online<br />
            <span className="text-[#92400E]">today.</span>
          </h2>

          <p className="mt-6 text-[#6B4220] text-lg leading-relaxed max-w-xl mx-auto">
            Request access and we will set up your café account — QR ordering, kitchen display, analytics,
            and everything else — within 24 hours.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/request-cafe"
              id="cta-request-btn"
              className="inline-flex items-center gap-2 px-9 py-4 rounded-full bg-[#92400E] text-white font-semibold text-base hover:bg-[#7A3508] transition-all duration-200 shadow-lg shadow-[#92400E]/25 hover:shadow-xl hover:shadow-[#92400E]/30 hover:-translate-y-0.5 w-full sm:w-auto justify-center"
            >
              Request Café Account
              <ArrowRight size={16} />
            </Link>
            <Link
              href="/contact"
              id="cta-contact-btn"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full border-2 border-[#D4A574] text-[#44260F] font-semibold text-base hover:bg-[#FEF0D8] transition-all duration-200 w-full sm:w-auto justify-center"
            >
              Talk to us first
            </Link>
          </div>
        </motion.div>

        {/* Trust row */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
          className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3"
        >
          {TRUST.map((t) => (
            <span key={t.text} className="flex items-center gap-2 text-sm text-[#6B4220]">
              <t.icon size={14} className="text-[#15803D] shrink-0" />
              {t.text}
            </span>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
