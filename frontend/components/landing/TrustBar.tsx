'use client';

import { Star } from 'lucide-react';

const CAFES = [
  'Himalayan Java House',
  'Thamel Brew Co.',
  'Lakeside Roastery',
  'Patan Courtyard',
  'Garden of Dreams Café',
  'Boudha Coffee House',
  'Summit Espresso Bar',
  'Pashupatinath Tea House',
];

export default function TrustBar() {
  const doubled = [...CAFES, ...CAFES];

  return (
    <section className="bg-[#FBF1DF] border-y border-[#F0E3CC] py-5 overflow-hidden">
      <p className="text-center text-xs font-satoshi font-bold text-[#92400E] uppercase tracking-[0.15em] mb-4">
        Trusted by modern cafés across Nepal
      </p>
      <div className="flex overflow-hidden">
        <div className="marquee-track flex items-center gap-10 whitespace-nowrap">
          {doubled.map((name, i) => (
            <div key={i} className="flex items-center gap-2.5 shrink-0">
              <Star size={12} className="text-[#92400E] fill-[#92400E]" />
              <span className="text-sm font-satoshi font-semibold text-[#6B4220]">{name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
