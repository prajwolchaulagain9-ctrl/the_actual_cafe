'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Coffee, Scan } from 'lucide-react';
import Link from 'next/link';

const EASE = [0.16, 1, 0.3, 1] as const;

export default function CTA() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="contact" className="bg-[#FFFBF3] py-24 md:py-32">
      <div className="max-w-5xl mx-auto px-5 md:px-10">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 40 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.9, ease: EASE }}
          className="relative rounded-3xl overflow-hidden border border-[#F0E3CC] bg-[#FBF1DF]"
        >
          {/* Warm glow blobs */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 right-0 w-[500px] h-[400px] opacity-40"
              style={{ background: 'radial-gradient(ellipse, #FBEAD7 0%, transparent 65%)' }} />
            <div className="absolute bottom-0 left-0 w-[300px] h-[300px] opacity-30"
              style={{ background: 'radial-gradient(ellipse, #FBEAD7 0%, transparent 70%)' }} />
          </div>

          <div className="relative z-10 flex flex-col items-center text-center px-8 py-16 md:py-24">
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={inView ? { opacity: 1, scale: 1 } : {}}
              transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
              className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5"
            >
              Get started today
            </motion.span>

            <motion.h2
              initial={{ opacity: 0, y: 30 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
              className="text-4xl md:text-6xl font-satoshi font-bold text-[#111111] tracking-tight mb-5"
            >
              Ready to modernise<br className="hidden sm:block" /> your café?
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8, ease: EASE, delay: 0.25 }}
              className="text-[#6B4220] font-satoshi max-w-lg mb-10 leading-relaxed"
            >
              Join the next generation of cafés modernising with SwadSync. Setup takes less than a day and we&apos;ll help you every step of the way.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8, ease: EASE, delay: 0.35 }}
              className="flex flex-col sm:flex-row items-center gap-3"
            >
              <motion.a
                href="mailto:hello@swadsync.com?subject=SwadSync Demo Request"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#92400E] text-white font-satoshi font-semibold shadow-xl shadow-[#92400E]/20 hover:shadow-[#92400E]/40 transition-shadow"
              >
                <Coffee size={16} />
                Book a free demo
              </motion.a>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/qr-gate"
                  className="flex items-center gap-2 px-8 py-3.5 rounded-full border border-[#E0CBA3] bg-white text-[#44260F] font-satoshi font-semibold hover:bg-[#FBEAD7]/50 transition-colors shadow-sm"
                >
                  <Scan size={16} />
                  I&apos;m at a Café
                </Link>
              </motion.div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
