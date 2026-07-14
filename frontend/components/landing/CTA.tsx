'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Coffee, Scan, ArrowRight } from 'lucide-react';
import Link from 'next/link';

const EASE = [0.16, 1, 0.3, 1] as const;

const STATS = [
  { value: '4', label: 'भूमिका', labelEn: 'User roles' },
  { value: '14', label: 'दिन निःशुल्क', labelEn: 'Free trial' },
  { value: 'QR', label: 'अर्डरिङ', labelEn: 'First ordering' },
];

export default function CTA() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="contact" className="bg-[#FFFBF3] py-16 sm:py-24 md:py-32">
      <div className="max-w-5xl mx-auto px-5 md:px-10">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 40 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.9, ease: EASE }}
          className="relative rounded-3xl overflow-hidden border border-[#E8D5B7]"
          style={{ background: 'linear-gradient(135deg, #44260F 0%, #2A1A0E 60%, #1C1208 100%)' }}
        >
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute -top-24 -right-24 w-[500px] h-[500px] rounded-full opacity-20"
              style={{ background: 'radial-gradient(ellipse, #F59E0B 0%, transparent 65%)' }} />
            <div className="absolute -bottom-32 -left-16 w-[400px] h-[400px] rounded-full opacity-10"
              style={{ background: 'radial-gradient(ellipse, #C67C4E 0%, transparent 70%)' }} />
            <div className="absolute inset-0 opacity-[0.04]"
              style={{ backgroundImage: 'repeating-linear-gradient(0deg, #fff 0px, #fff 1px, transparent 1px, transparent 60px), repeating-linear-gradient(90deg, #fff 0px, #fff 1px, transparent 1px, transparent 60px)' }} />
          </div>

          <div className="relative z-10 flex flex-col items-center text-center px-6 sm:px-8 py-12 sm:py-16 md:py-20">
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={inView ? { opacity: 1, scale: 1 } : {}}
              transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
              className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-white/80 mb-6"
            >
              आज नै सुरु गर्नुहोस्
            </motion.span>

            <motion.h2
              initial={{ opacity: 0, y: 30 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
              className="text-3xl sm:text-4xl md:text-6xl font-fraunces font-bold text-white tracking-tight mb-3 sm:mb-5 leading-[1.05]"
            >
              तपाईंको क्याफे<br className="hidden sm:block" /> Swad Link मा चलाउनुहोस्
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
              className="text-white/50 max-w-lg mb-2 text-sm"
            >
              Ready to run your cafe through Swad Link?
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8, ease: EASE, delay: 0.25 }}
              className="text-white/65 max-w-lg mb-8 sm:mb-10 leading-relaxed text-base sm:text-lg font-devanagari"
            >
              खाता अनुरोध गर्नुहोस्, मेनु, टेबल, कर्मचारी, र ग्राहक अर्डरिङ कन्फिगर गर्नुहोस्।
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, ease: EASE, delay: 0.32 }}
              className="flex items-center gap-6 sm:gap-8 mb-8 sm:mb-10"
            >
              {STATS.map((s, i) => (
                <div key={s.labelEn} className={`flex flex-col items-center ${i !== STATS.length - 1 ? 'pr-6 sm:pr-8 border-r border-white/15' : ''}`}>
                  <span className="text-xl sm:text-2xl font-fraunces font-bold text-[#F59E0B]">{s.value}</span>
                  <span className="text-[10px] sm:text-xs text-white/50 mt-0.5 font-devanagari">{s.label}</span>
                </div>
              ))}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8, ease: EASE, delay: 0.38 }}
              className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto"
            >
              <motion.a
                href="/pricing"
                whileTap={{ scale: 0.97 }}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-[#F59E0B] text-[#44260F] font-bold shadow-[0_8px_32px_rgba(245,158,11,0.35)] hover:bg-[#D97706] transition-all duration-200 group min-h-[48px] active:bg-[#D97706]"
              >
                <Coffee size={16} />
                निःशुल्क सुरु गर्नुहोस्
                <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
              </motion.a>
              <motion.div whileTap={{ scale: 0.97 }}>
                <Link
                  href="/qr-gate"
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3.5 rounded-full border border-white/25 bg-white/8 text-white font-semibold hover:bg-white/15 transition-colors backdrop-blur-sm min-h-[48px] active:bg-white/15"
                >
                  <Scan size={16} />
                  म क्याफेमा छु
                </Link>
              </motion.div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
