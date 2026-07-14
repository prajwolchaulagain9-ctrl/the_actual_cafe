'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Check, Zap, ArrowRight } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const TIERS = [
  {
    name: 'ट्रायल',
    nameEn: 'Trial',
    price: 'निःशुल्क',
    priceEn: 'Free',
    period: '14 दिन',
    description: 'पूरा प्रणाली, कुनै शुल्क छैन, कुनै कार्ड चाहिँदैन। पहिलो दिनदेखि आफ्नो क्याफे सेटअप गर्नुहोस्।',
    accent: '#C67C4E',
    accentBg: '#FBF0E6',
    featured: false,
    slug: 'trial',
    features: [
      'मेनु व्यवस्थापन र QR अर्डरिङ',
      'टेबल, किचन डिस्प्ले र POS',
      'कर्मचारी व्यवस्थापन',
      'ग्राहक CRM र लोयल्टी',
      'इन्भेन्टरी र खर्च',
      'समीक्षा, कुपन र कस्टम थिम',
    ],
  },
  {
    name: 'सदस्यता',
    nameEn: 'Quote-based',
    price: 'सम्पर्क गर्नुहोस्',
    priceEn: 'Contact us',
    period: 'स्केलमा आधारित',
    description: 'तपाईंको टेबल सङ्ख्या, शाखा सङ्ख्या, र सहयोग आवश्यकताअनुसार मूल्य।',
    accent: '#92400E',
    accentBg: '#44260F',
    featured: true,
    slug: 'subscribed',
    features: [
      'सबै ट्रायल सुविधाहरू समावेश',
      'QR र डाइन-इन अर्डरिङ',
      'पूर्ण एनालिटिक्स र रिपोर्ट',
      'WhatsApp ग्राहक सन्देश',
      'बहु-शाखा सहयोग',
      'प्राथमिकता सहयोग',
    ],
  },
];

const TRIAL_PERKS = [
  { ne: '14 दिन पूर्ण पहुँच', en: '14-day full access' },
  { ne: 'कुनै सेटअप शुल्क छैन', en: 'No setup fee' },
  { ne: 'कार्ड चाहिँदैन', en: 'No credit card' },
  { ne: 'सबै सुविधा समावेश', en: 'All features' },
];

export default function Pricing() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="pricing" className="bg-[#FBF1DF] py-16 sm:py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">

        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="text-center mb-10 sm:mb-14"
        >
          <span className="inline-flex items-center gap-2 bg-[#92400E]/8 border border-[#92400E]/15 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5">
            स्केल-आधारित मूल्य
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-3 sm:mb-4">
            तपाईंको स्केलमा<br className="hidden sm:block" /> आधारित मूल्य।
          </h2>
          <p className="text-xs sm:text-sm text-[#6B4220]/50 max-w-xl mx-auto mb-2">
            Get a quote based on your scale.
          </p>
          <p className="text-[#6B4220] max-w-xl mx-auto leading-relaxed text-base sm:text-lg font-devanagari">
            निःशुल्क ट्रायलबाट सुरु गर्नुहोस् र हरेक सुविधा पहुँच गर्नुहोस्। तयार हुँदा सदस्यता लिनुहोस् — एउटै योजना, पूर्ण पहुँच।
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
          className="mb-8 sm:mb-10 flex flex-wrap items-center justify-center gap-3 sm:gap-4 bg-[#44260F] text-white rounded-2xl px-5 sm:px-6 py-4 mx-auto max-w-3xl"
        >
          <div className="flex items-center gap-2 shrink-0">
            <Zap size={18} className="text-[#F59E0B] fill-[#F59E0B]" />
            <span className="font-fraunces font-bold text-base sm:text-lg">ट्रायल समावेश</span>
          </div>
          <div className="hidden sm:block w-px h-5 bg-white/20" />
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            {TRIAL_PERKS.map((perk) => (
              <span key={perk.en} className="flex items-center gap-1.5 text-xs sm:text-sm text-white/80 font-devanagari">
                <Check size={12} className="text-[#4ADE80] shrink-0" /> {perk.ne}
              </span>
            ))}
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start max-w-3xl mx-auto">
          {TIERS.map((tier, i) => (
            <motion.div
              key={tier.nameEn}
              initial={{ opacity: 0, y: 40 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, ease: EASE, delay: 0.15 + i * 0.1 }}
              className={`relative flex flex-col rounded-3xl border p-6 sm:p-7 ${
                tier.featured
                  ? 'bg-[#44260F] border-[#44260F] shadow-2xl shadow-[#44260F]/30'
                  : 'bg-white border-[#F0E3CC] hover:border-[#D4B896] hover:shadow-xl transition-all duration-300'
              }`}
            >
              {tier.featured && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#F59E0B] text-[#44260F] text-[11px] font-bold uppercase tracking-widest px-4 py-1.5 rounded-full shadow-lg whitespace-nowrap">
                  पूर्ण पहुँच · सबै सुविधा
                </div>
              )}

              <div className="mb-5 sm:mb-6">
                <span className={`inline-block text-xs font-bold uppercase tracking-[0.12em] mb-3 ${tier.featured ? 'text-[#F59E0B]' : 'text-[#92400E]'}`}>
                  {tier.name}
                </span>
                <div className="flex items-baseline gap-1.5 mb-1">
                  <p className={`text-2xl sm:text-3xl font-fraunces font-bold ${tier.featured ? 'text-white' : 'text-[#1C1208]'}`}>{tier.price}</p>
                  <span className={`text-xs sm:text-sm ${tier.featured ? 'text-white/60' : 'text-[#6B4220]/70'}`}>{tier.period}</span>
                </div>
                <p className={`text-sm leading-relaxed font-devanagari ${tier.featured ? 'text-white/70' : 'text-[#6B4220]'}`}>{tier.description}</p>
              </div>

              <ul className="flex flex-col gap-2.5 mb-6 flex-1">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check size={14} className={`mt-0.5 shrink-0 ${tier.featured ? 'text-[#4ADE80]' : 'text-[#15803D]'}`} />
                    <span className={`text-sm font-devanagari ${tier.featured ? 'text-white/90' : 'text-[#44260F]'}`}>{feature}</span>
                  </li>
                ))}
              </ul>

              <a
                href={`/request-cafe?plan=${tier.slug}`}
                className={`mt-auto w-full flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold transition-all duration-200 group min-h-[48px] active:scale-[0.98] ${
                  tier.featured
                    ? 'bg-[#F59E0B] text-[#44260F] hover:bg-[#D97706] shadow-lg active:bg-[#D97706]'
                    : 'border border-[#92400E]/25 text-[#92400E] hover:bg-[#FBEAD7] bg-white active:bg-[#FBEAD7]'
                }`}
              >
                {tier.featured ? 'सम्पर्क गर्नुहोस्' : 'निःशुल्क ट्रायल सुरु'}
                <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </a>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, ease: EASE, delay: 0.35 }}
          className="mt-8 rounded-3xl border border-[#E8D5B7] bg-white px-6 py-7 text-center shadow-sm"
        >
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#92400E]">पहिले प्रयोग गर्न चाहनुहुन्छ?</p>
          <h3 className="mt-2 text-xl sm:text-2xl font-fraunces font-bold text-[#1C1208]">निःशुल्क ट्रायल लिनुहोस्</h3>
          <p className="mt-2 text-sm text-[#6B4220] max-w-2xl mx-auto leading-relaxed font-devanagari">
            निःशुल्क ट्रायल खाता अनुरोध गर्नुहोस् र सदस्यता लिनुअघि हरेक सुविधा अन्वेषण गर्नुहोस्। कार्ड चाहिँदैन।
          </p>
          <a
            href="/request-cafe?plan=trial"
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#44260F] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2A1A0E] active:bg-[#2A1A0E] min-h-[48px]"
          >
            निःशुल्क ट्रायल लिनुहोस्
            <ArrowRight size={14} />
          </a>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.6, ease: EASE, delay: 0.5 }}
          className="mt-8 sm:mt-10 text-center text-sm text-[#6B4220] font-devanagari"
        >
          सबै सुविधा ट्रायलमा समावेश छन्। चालु प्रयोगको लागि,{' '}
          <a href="mailto:hello@swadlink.com" className="underline underline-offset-2 hover:text-[#92400E] transition-colors">hello@swadlink.com</a>{' '}
          मा सम्पर्क गर्नुहोस्।
        </motion.p>
      </div>
    </section>
  );
}
