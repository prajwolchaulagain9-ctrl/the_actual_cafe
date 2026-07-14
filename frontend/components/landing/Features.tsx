'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import {
  ChefHat, ClipboardList, Palette, Package, QrCode,
  Star, Ticket, UserCog, Users,
} from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const FEATURE_GROUPS = [
  {
    group: 'ग्राहकको लागि',
    groupEn: 'For Guests',
    color: '#3B82F6',
    items: [
      { icon: QrCode, title: 'QR स्क्यान र लाइभ ट्र्याकिङ', titleEn: 'QR & Live Tracking', text: 'टेबलमा QR स्क्यान गर्नुहोस्, अर्डर गर्नुहोस्, र भान्साबाट तयार हुँदासम्म लाइभ ट्र्याक गर्नुहोस्।' },
      { icon: Star, title: 'समीक्षा र लोयल्टी', titleEn: 'Reviews & Loyalty', text: 'अर्डर पछि समीक्षा दिनुहोस् र भविष्यको भ्रमणमा रिडिम गर्न लोयल्टी पोइन्ट कमाउनुहोस्।' },
      { icon: Users, title: 'ग्राहक खाता', titleEn: 'Customer Accounts', text: 'इमेल वा Google ले लग इन गर्नुहोस् — अर्डर इतिहास, लोयल्टी पोइन्ट, र रिवार्ड हेर्नुहोस्।' },
    ],
  },
  {
    group: 'क्याफे मालिकको लागि',
    groupEn: 'For Cafe Owners',
    color: '#92400E',
    items: [
      { icon: ClipboardList, title: 'टेबल र QR व्यवस्थापन', titleEn: 'Table & QR Management', text: 'टेबल थप्नुहोस्, QR कोड जेनरेट गर्नुहोस्, र लाइभ टेबल स्थिति हेर्नुहोस्।' },
      { icon: Palette, title: 'ब्रान्ड अनुभव', titleEn: 'Branded Experience', text: 'ग्राहकको मोबाइल मेनुमा आफ्नो रंग, फन्ट, र थिम राख्नुहोस्।' },
      { icon: Package, title: 'इन्भेन्टरी र खर्च', titleEn: 'Inventory & Expenses', text: 'स्टक अलर्ट, VAT सहितको बिलिङ, र वास्तविक-समयमा नाफा-नोक्सान ट्र्याक गर्नुहोस्।' },
    ],
  },
  {
    group: 'कर्मचारीको लागि',
    groupEn: 'For Staff',
    color: '#F97316',
    items: [
      { icon: ChefHat, title: 'किचन डिस्प्ले र POS', titleEn: 'Live KDS & POS', text: 'वास्तविक-समय किचन डिस्प्ले र काउन्टर POS — WebSocket ले तुरुन्तै अपडेट।' },
      { icon: Ticket, title: 'छुट र कुपन', titleEn: 'Discount Engine', text: 'प्रतिशत वा फ्ल्याट-रेट कुपन कोड बनाउनुहोस् र चेकआउटमा लाइभ प्रिभ्यु हेर्नुहोस्।' },
      { icon: UserCog, title: 'एकीकृत कर्मचारी पहुँच', titleEn: 'Unified Staff Access', text: 'POS, किचन, र अर्डर — सबै एउटै भूमिकाबाट व्यवस्थापन।' },
    ],
  },
];

type FeatureItem = { icon: typeof QrCode; title: string; titleEn: string; text: string };

function FeatureCard({ icon: Icon, title, titleEn, text, color, index }: FeatureItem & { color: string; index: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, ease: EASE, delay: (index % 3) * 0.08 }}
      className="group relative bg-white rounded-2xl p-5 border border-[#F0E3CC] hover:border-[#D4B896] hover:shadow-[0_8px_32px_rgba(146,64,14,0.08)] transition-all duration-300 cursor-default"
    >
      <div
        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{ background: `radial-gradient(ellipse at 0% 0%, ${color}0d 0%, transparent 55%)` }}
      />
      <div className="mb-4">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 duration-300"
          style={{ background: `${color}15` }}
        >
          <Icon size={19} style={{ color }} />
        </div>
      </div>
      <h3 className="font-fraunces font-bold text-[#1C1208] text-[15px] mb-0.5 leading-snug">{title}</h3>
      <p className="text-[11px] text-[#6B4220]/50 font-medium mb-1.5">{titleEn}</p>
      <p className="text-sm text-[#6B4220]/80 leading-relaxed font-devanagari">{text}</p>
    </motion.div>
  );
}

function FeatureGroup({ group, groupEn, color, items, globalOffset }: { group: string; groupEn: string; color: string; items: FeatureItem[]; globalOffset: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <div>
      <motion.div
        ref={ref}
        initial={{ opacity: 0, x: -20 }}
        animate={inView ? { opacity: 1, x: 0 } : {}}
        transition={{ duration: 0.6, ease: EASE }}
        className="flex items-center gap-3 mb-6"
      >
        <span className="h-px w-10" style={{ background: color, opacity: 0.35 }} />
        <div>
          <span className="text-sm font-bold font-devanagari" style={{ color }}>{group}</span>
          <span className="text-[10px] text-[#6B4220]/50 ml-2 font-medium uppercase tracking-wider">{groupEn}</span>
        </div>
      </motion.div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((f, i) => (
          <FeatureCard key={f.titleEn} icon={f.icon} title={f.title} titleEn={f.titleEn} text={f.text} color={color} index={globalOffset + i} />
        ))}
      </div>
    </div>
  );
}

export default function Features() {
  const headRef = useRef(null);
  const headInView = useInView(headRef, { once: true, margin: '-80px' });

  return (
    <section id="features" className="bg-[#FFFBF3] py-16 sm:py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div
          ref={headRef}
          initial={{ opacity: 0, y: 30 }}
          animate={headInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-14 sm:mb-20"
        >
          <span className="inline-flex items-center gap-2 bg-[#92400E]/8 border border-[#92400E]/15 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5">
            हरेक भूमिका, हरेक कार्यप्रवाह
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-3 sm:mb-4">
            तपाईंको क्याफेको हरेक<br className="hidden sm:block" /> व्यक्तिको लागि बनाइएको।
          </h2>
          <p className="text-sm sm:text-base text-[#6B4220]/60 max-w-xl mx-auto mb-2">
            Built for every person in your cafe.
          </p>
          <p className="text-[#6B4220] max-w-xl mx-auto leading-relaxed text-base sm:text-lg font-devanagari">
            Swad Link ले हरेक कामलाई सही पेजमा छुट्याउँछ — QR स्क्यान गर्ने ग्राहकदेखि सेवा चलाउने टोलीसम्म।
          </p>
        </motion.div>

        <div className="flex flex-col gap-12 sm:gap-16">
          {FEATURE_GROUPS.map((group, gi) => (
            <FeatureGroup key={group.groupEn} {...group} globalOffset={gi * 3} />
          ))}
        </div>
      </div>
    </section>
  );
}
