'use client';

import { Coffee } from 'lucide-react';

const CAFES = [
  'Himalayan Java House',
  'Thamel Brew Co.',
  'Lakeside Roastery',
  'Patan Courtyard Café',
  'Garden of Dreams Café',
  'Boudha Coffee House',
  'Summit Espresso Bar',
  'Pashupatinath Tea House',
  'Durbar Square Roast',
  'Pokhara Lakeside Brew',
];

export default function TrustBar() {
  const doubled = [...CAFES, ...CAFES];

  return (
    <section className="border-y border-[#F0E3CC] py-5 overflow-hidden" style={{ background: '#FBF1DF' }}>
      <p className="text-center text-[10px] font-jakarta font-bold text-[#92400E]/60 uppercase tracking-[0.18em] mb-4">
        Trusted by modern cafés across Nepal
      </p>
      <div className="flex overflow-hidden">
        <div className="marquee-track flex items-center gap-10 whitespace-nowrap">
          {doubled.map((name, i) => (
            <div key={i} className="flex items-center gap-2.5 shrink-0">
              <Coffee size={11} className="text-[#92400E]/40 shrink-0" />
              <span className="text-sm font-jakarta font-semibold text-[#6B4220]">{name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
