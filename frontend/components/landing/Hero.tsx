'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Coffee, Scan, ShieldCheck, Smartphone, Users, Zap } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const TRUST_SIGNALS = [
  { value: '14 दिन', label: 'Free trial', labelNe: 'निःशुल्क परीक्षण', icon: Zap },
  { value: 'QR', label: 'Scan & Order', labelNe: 'स्क्यान र अर्डर', icon: Smartphone },
  { value: '4+', label: 'User roles', labelNe: 'प्रयोगकर्ता भूमिका', icon: Users },
];

const FLOWS = [
  { en: 'Guest scans table QR', ne: 'ग्राहकले QR स्क्यान गर्छ' },
  { en: 'Kitchen marks order ready', ne: 'भान्साले अर्डर तयार गर्छ' },
  { en: 'Staff completes the order', ne: 'कर्मचारीले अर्डर पूरा गर्छ' },
];

function fadeUp(delay = 0) {
  return {
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.9, ease: EASE, delay },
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
    <div className="relative w-28 h-28 sm:w-32 sm:h-32 bg-white/90 backdrop-blur-sm rounded-2xl p-2.5 shadow-2xl shadow-black/30 overflow-hidden border border-white/30">
      <div className="grid gap-[1.5px]" style={{ gridTemplateColumns: 'repeat(21, 1fr)' }}>
        {modules.map((m, i) => <div key={i} className={`aspect-square rounded-[1px] ${m ? 'bg-[#44260F]' : 'bg-transparent'}`} />)}
      </div>
      <div className="scan-beam absolute left-2 right-2 h-[2px] rounded-full" style={{ background: 'linear-gradient(to right, transparent, #92400E, transparent)' }} />
      <div className="absolute inset-0 rounded-2xl border-2 border-[#92400E]/30" />
    </div>
  );
}

export default function Hero() {
  return (
    <section className="relative min-h-[100dvh] flex flex-col items-center justify-center overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#44260F] via-[#5C3415] to-[#2C1406]" />
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&q=50')", backgroundSize: 'cover', backgroundPosition: 'center' }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, rgba(68,38,15,0.92) 0%, rgba(68,38,15,0.75) 56%, rgba(44,20,6,0.88) 100%)' }} />

      <div className="relative z-10 flex flex-col items-center text-center px-5 max-w-5xl mx-auto pt-24 sm:pt-28 pb-16 sm:pb-20 w-full">
        <motion.div {...fadeUp(0.1)}>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur border border-white/20 px-4 py-1.5 text-sm font-medium text-white/90 mb-6 sm:mb-8 shadow-sm">
            <ShieldCheck size={15} /> नेपालको क्याफेको लागि बनाइएको
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE, delay: 0.2 }}
          className="text-5xl sm:text-6xl md:text-8xl font-fraunces font-bold text-white leading-[1.0]"
        >
          Swad Link
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE, delay: 0.35 }}
          className="mt-4 sm:mt-5 text-lg sm:text-xl md:text-2xl text-white/85 leading-relaxed max-w-3xl"
        >
          QR अर्डरिङ, क्याफे सञ्चालन, कर्मचारी व्यवस्थापन, ग्राहक खाता, र रिपोर्टिङ — एउटै प्रणालीमा।
        </motion.p>

        <motion.p {...fadeUp(0.5)} className="max-w-2xl text-sm sm:text-base text-white/65 leading-relaxed mt-3 mb-8 sm:mb-10">
          QR ordering, cafe operations, staff workflows, customer accounts, and reporting — all connected in one system built for Nepal.
        </motion.p>

        {/* Trust signals — visible on all screens */}
        <motion.div {...fadeUp(0.55)} className="grid grid-cols-3 gap-3 sm:gap-4 mb-8 sm:mb-10 w-full max-w-md">
          {TRUST_SIGNALS.map((item) => (
            <div key={item.label} className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl px-3 py-3 sm:py-4 text-center">
              <item.icon size={20} className="mx-auto mb-1.5 text-white/80" />
              <p className="text-xl sm:text-2xl font-bold text-white">{item.value}</p>
              <p className="text-[10px] sm:text-xs text-white/60 mt-0.5 font-devanagari">{item.labelNe}</p>
            </div>
          ))}
        </motion.div>

        <motion.div {...fadeUp(0.7)} className="flex flex-col sm:flex-row items-center gap-3 mb-6 sm:mb-8 w-full sm:w-auto">
          <motion.a
            href="/pricing"
            whileTap={{ scale: 0.97 }}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[#92400E] hover:bg-[#78350F] text-white rounded-2xl px-8 py-4 font-semibold text-base sm:text-lg shadow-2xl shadow-[#92400E]/40 transition-colors active:bg-[#78350F] min-h-[52px]"
          >
            <Coffee size={18} /> निःशुल्क सुरु गर्नुहोस्
          </motion.a>
          <motion.a
            href="/how-it-works"
            whileTap={{ scale: 0.97 }}
            className="w-full sm:w-auto flex items-center justify-center gap-2 border border-white/40 text-white rounded-2xl px-8 py-4 font-semibold text-base sm:text-lg hover:bg-white/10 backdrop-blur-sm transition-colors active:bg-white/10 min-h-[52px]"
          >
            कसरी काम गर्छ हेर्नुहोस्
          </motion.a>
        </motion.div>

        <motion.div {...fadeUp(0.85)}>
          <Link href="/qr-gate" className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-white/20 text-white/80 font-semibold text-sm hover:bg-white/10 transition-all backdrop-blur-sm active:bg-white/10 min-h-[44px]">
            <Scan size={15} /> म क्याफेमा छु — स्क्यान गर्नुहोस्
          </Link>
        </motion.div>

        <motion.div {...fadeUp(1)} className="mt-10 sm:mt-14 flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
          <QRVisual />
          <div className="flex flex-col gap-3 text-left">
            {FLOWS.map((flow, i) => (
              <div key={flow.en} className="flex items-center gap-2.5 bg-white/90 backdrop-blur-sm border border-white/30 rounded-xl px-3.5 py-2.5 shadow-xl shadow-black/20 text-xs sm:text-sm">
                <span className="w-7 h-7 rounded-full bg-[#92400E] text-white flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span>
                <div className="min-w-0">
                  <span className="text-[#44260F] font-semibold block">{flow.en}</span>
                  <span className="text-[#6B4220] text-[11px] font-devanagari block">{flow.ne}</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-24 pointer-events-none" style={{ background: 'linear-gradient(to bottom, transparent, #FFFBF3)' }} />
    </section>
  );
}
