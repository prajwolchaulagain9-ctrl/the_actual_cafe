'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Send, UtensilsCrossed, QrCode } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const STEPS = [
  {
    number: '1',
    icon: Send,
    title: 'Request access',
    description: 'Fill out a quick form — we review and set up your cafe profile within 24 hours.',
    color: 'text-saffron',
    bg: 'bg-saffron/8',
    border: 'border-saffron/20',
  },
  {
    number: '2',
    icon: UtensilsCrossed,
    title: 'Add your menu',
    description: 'Upload items, set prices, organize categories. Import from a spreadsheet or add manually.',
    color: 'text-forest',
    bg: 'bg-forest/8',
    border: 'border-forest/20',
  },
  {
    number: '3',
    icon: QrCode,
    title: 'Go live',
    description: 'Print QR codes for each table and start accepting orders. Your customers don\'t need an app.',
    color: 'text-turmeric',
    bg: 'bg-turmeric/8',
    border: 'border-turmeric/20',
  },
];

export default function HowItWorks() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section ref={ref} id="how-it-works" className="py-24 md:py-32 bg-white">
      <div className="max-w-6xl mx-auto px-5 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-center mb-16"
        >
          <h2 className="font-fraunces text-3xl md:text-4xl lg:text-5xl font-bold text-ink tracking-tight">
            Up and running in 3 steps
          </h2>
          <p className="mt-4 text-ink-soft text-base md:text-lg max-w-xl mx-auto">
            No complex setup or long onboarding. Go from sign-up to live orders in a day.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {STEPS.map((step, i) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.12, ease: EASE }}
              className="relative"
            >
              {/* Connector line (hidden on mobile, hidden on last) */}
              {i < STEPS.length - 1 && (
                <div className="hidden md:block absolute top-10 left-[calc(50%+40px)] right-[-40px] h-px bg-border" />
              )}

              <div className="text-center">
                <div className={`w-14 h-14 rounded-2xl ${step.bg} border ${step.border} flex items-center justify-center mx-auto mb-5`}>
                  <step.icon size={24} className={step.color} />
                </div>
                <span className={`inline-block text-xs font-bold ${step.color} uppercase tracking-wider mb-2`}>
                  Step {step.number}
                </span>
                <h3 className="font-semibold text-ink text-lg mb-2">{step.title}</h3>
                <p className="text-ink-soft text-sm leading-relaxed max-w-xs mx-auto">{step.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
