'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { BadgeCheck, ClipboardList, ChefHat, Palette, QrCode } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const STEPS = [
  {
    step: '01', icon: ClipboardList,
    title: 'क्याफे खाता अनुरोध',
    titleEn: 'Request a cafe account',
    text: 'सार्वजनिक पेजबाट आफ्नो क्याफेको नाम, सम्पर्क, र स्थान पेश गर्नुहोस्।',
    accent: '#C67C4E', accentBg: '#FBF0E6',
  },
  {
    step: '02', icon: BadgeCheck,
    title: 'समीक्षा र स्वीकृति',
    titleEn: 'Reviewed & approved',
    text: 'हाम्रो टोलीले अनुरोध समीक्षा गर्छ, क्याफे बनाउँछ, र तपाईंको ट्रायल सुरु गर्छ।',
    accent: '#15803D', accentBg: '#F0FBF4',
  },
  {
    step: '03', icon: Palette,
    title: 'मालिकले कन्फिगर गर्छ',
    titleEn: 'Owner configures',
    text: 'मेनु, टेबल, QR कोड, कर्मचारी, र थिम — सबै निःशुल्क ट्रायलमा सेटअप गर्नुहोस्।',
    accent: '#92400E', accentBg: '#FBF1E8',
  },
  {
    step: '04', icon: QrCode,
    title: 'ग्राहकले स्क्यान र अर्डर गर्छ',
    titleEn: 'Customers order',
    text: 'ग्राहकले QR स्क्यान गर्छ, मेनु हेर्छ, अर्डर गर्छ, र लाइभ ट्र्याक गर्छ।',
    accent: '#3B82F6', accentBg: '#EFF6FF',
  },
  {
    step: '05', icon: ChefHat,
    title: 'कर्मचारीले पूरा गर्छ',
    titleEn: 'Staff fulfills',
    text: 'POS, किचन डिस्प्ले, र अर्डर व्यवस्थापन — सबै वास्तविक-समयमा।',
    accent: '#F97316', accentBg: '#FFF7ED',
  },
];

function StepCard({ s, i }: { s: typeof STEPS[0]; i: number }) {
  const stepRef = useRef(null);
  const stepInView = useInView(stepRef, { once: true, margin: '-60px' });
  const Icon = s.icon;
  return (
    <motion.div
      ref={stepRef}
      initial={{ opacity: 0, y: 36 }}
      animate={stepInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, ease: EASE, delay: i * 0.1 }}
      className="relative flex flex-col items-center text-center group"
    >
      <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full border-[2.5px] border-white flex items-center justify-center text-[11px] font-bold text-white z-20 shadow-sm"
        style={{ background: s.accent }}>
        {s.step}
      </div>

      <div
        className="w-20 h-20 sm:w-[96px] sm:h-[96px] rounded-3xl flex items-center justify-center mb-5 sm:mb-6 shadow-[0_4px_20px_rgba(0,0,0,0.06)] relative z-10 transition-transform duration-300 group-hover:-translate-y-1"
        style={{ background: s.accentBg, border: `1.5px solid ${s.accent}25` }}
      >
        <Icon size={32} className="sm:hidden" style={{ color: s.accent }} />
        <Icon size={36} className="hidden sm:block" style={{ color: s.accent }} />
      </div>

      <h3 className="font-fraunces font-bold text-[#1C1208] text-[15px] sm:text-[17px] mb-1 leading-snug">{s.title}</h3>
      <p className="text-[10px] text-[#6B4220]/40 mb-1.5">{s.titleEn}</p>
      <p className="text-sm text-[#6B4220]/80 leading-relaxed max-w-[220px] font-devanagari">{s.text}</p>
    </motion.div>
  );
}

export default function HowItWorks() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="how-it-works" className="py-16 sm:py-24 md:py-32" style={{ background: 'linear-gradient(180deg, #FFFBF3 0%, #FBF1DF 100%)' }}>
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-14 sm:mb-20"
        >
          <span className="inline-flex items-center gap-2 bg-[#92400E]/8 border border-[#92400E]/15 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5">
            सञ्चालन प्रवाह
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-3 sm:mb-4">
            अनुरोधदेखि<br className="hidden sm:block" /> पूरा अर्डरसम्म।
          </h2>
          <p className="text-xs sm:text-sm text-[#6B4220]/50 max-w-xl mx-auto mb-2">
            From request to completed order.
          </p>
          <p className="text-[#6B4220] max-w-xl mx-auto leading-relaxed text-base sm:text-lg font-devanagari">
            Swad Link क्याफे अनुरोधबाट सुरु हुन्छ, त्यसपछि मालिक सेटअप, ग्राहक अर्डरिङ, र कर्मचारी पूर्तिमा जान्छ।
          </p>
        </motion.div>

        <div className="relative">
          <div className="hidden lg:block absolute top-[48px] left-[10%] right-[10%] h-px"
            style={{ background: 'linear-gradient(to right, transparent, #92400E22, #92400E33, #92400E22, transparent)' }} />

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-6 xl:gap-8">
            {STEPS.map((s, i) => <StepCard key={s.step} s={s} i={i} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
