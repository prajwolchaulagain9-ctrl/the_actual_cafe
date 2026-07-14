'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Building2, ChefHat, MonitorCog, ScanLine } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const AREAS = [
  {
    icon: ScanLine,
    title: 'सार्वजनिक र ग्राहक प्रवेश',
    titleEn: 'Public & customer entry',
    color: '#3B82F6',
    pages: ['/request-cafe', '/qr-gate', '/qr/[token]', '/menu', '/menu/track/[id]'],
    text: 'क्याफेले पहुँच अनुरोध गर्छ। ग्राहकले स्क्यान, ब्राउज, अर्डर, र ट्र्याक गर्छ।',
  },
  {
    icon: Building2,
    title: 'मालिक सञ्चालन',
    titleEn: 'Owner operations',
    color: '#92400E',
    pages: ['/owner/dashboard', '/owner/orders', '/owner/menu', '/owner/tables', '/owner/analytics'],
    text: 'मालिकले क्याफे कन्फिगर गर्छ, अर्डर समीक्षा गर्छ, कर्मचारी व्यवस्थापन गर्छ, र एनालिटिक्स ट्र्याक गर्छ।',
  },
  {
    icon: ChefHat,
    title: 'कर्मचारी कार्यान्वयन',
    titleEn: 'Staff execution',
    color: '#F97316',
    pages: ['/staff/pos', '/staff/kitchen', '/staff/orders', '/staff/dashboard'],
    text: 'POS, किचन डिस्प्ले, र अर्डर व्यवस्थापन — सबै एकीकृत कार्यप्रवाहमा।',
  },
  {
    icon: MonitorCog,
    title: 'ग्राहक खाता क्षेत्र',
    titleEn: 'Customer account area',
    color: '#15803D',
    pages: ['/customer/dashboard', '/customer/orders', '/customer/loyalty', '/customer/menu'],
    text: 'लगइन गरेका ग्राहकले अर्डर ट्र्याक गर्न, लोयल्टी प्रयोग गर्न, र फर्कन सक्छन्।',
  }
];

export default function SystemMap() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="system-map" className="bg-[#FBF1DF] py-16 sm:py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: EASE }} className="max-w-2xl mb-12">
          <span className="inline-block text-xs font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">बहु-पृष्ठ प्रणाली</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-3 sm:mb-4">
            हरेक भूमिकालाई<br className="hidden sm:block" /> आफ्नो ठाउँ।
          </h2>
          <p className="text-xs sm:text-sm text-[#6B4220]/50 max-w-xl mb-2">
            Every role gets a focused place to work.
          </p>
          <p className="text-[#6B4220] leading-relaxed text-base sm:text-lg font-devanagari">
            चार केन्द्रित क्षेत्रहरूले हरेक व्यक्तिलाई सही ठाउँमा काम गराउँछ — ग्राहक अर्डरिङदेखि मालिक एनालिटिक्स र कर्मचारी कार्यान्वयनसम्म।
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {AREAS.map((area, index) => {
            const Icon = area.icon;
            return (
              <motion.div
                key={area.titleEn}
                initial={{ opacity: 0, y: 32 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.65, ease: EASE, delay: index * 0.08 }}
                className="bg-white border border-[#F0E3CC] rounded-2xl p-5 flex flex-col min-h-[300px]"
              >
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: `${area.color}16` }}>
                  <Icon size={21} style={{ color: area.color }} />
                </div>
                <h3 className="font-fraunces text-base font-bold text-[#1C1208] mb-1">{area.title}</h3>
                <p className="text-[10px] text-[#6B4220]/40 mb-2">{area.titleEn}</p>
                <p className="text-sm text-[#6B4220] leading-relaxed mb-4 font-devanagari">{area.text}</p>
                <div className="mt-auto flex flex-col gap-1.5">
                  {area.pages.map((page) => (
                    <span key={page} className="font-mono text-[11px] text-[#44260F] bg-[#FBF1DF] border border-[#F0E3CC] rounded-lg px-2 py-1 truncate">
                      {page}
                    </span>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}