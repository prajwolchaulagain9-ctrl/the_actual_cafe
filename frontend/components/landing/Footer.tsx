'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/shared';
import { Mail, ArrowRight, Phone } from 'lucide-react';

const LINKS = [
  { label: 'विशेषताहरू', labelEn: 'Features', href: '/features' },
  { label: 'कसरी काम गर्छ', labelEn: 'How it works', href: '/how-it-works' },
  { label: 'मूल्य', labelEn: 'Pricing', href: '/pricing' },
  { label: 'गोपनीयता नीति', labelEn: 'Privacy', href: '/privacy' },
  { label: 'सर्तहरू', labelEn: 'Terms', href: '/terms' },
];

export default function Footer() {
  return (
    <footer style={{ background: '#1C1208' }} className="text-white/70">
      <div className="max-w-7xl mx-auto px-5 md:px-10 pt-14 pb-8">
        <div className="flex flex-col md:flex-row items-start justify-between gap-10 mb-10">
          <div className="max-w-xs">
            <BrandLogo size="sm" className="mb-4 brightness-0 invert opacity-90" />
            <p className="text-sm text-white/50 leading-relaxed font-devanagari">
              QR अर्डरिङ, क्याफे सञ्चालन, कर्मचारी कार्यप्रवाह, ग्राहक खाता, र रिपोर्टिङ — एउटै जोडिएको प्रणालीमा।
            </p>
            <p className="text-xs text-white/30 mt-2">
              Built for Nepal&apos;s modern cafe industry.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-10 gap-y-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/30 mb-3">उत्पादन</p>
              <div className="flex flex-col gap-2">
                {LINKS.map((l) => (
                  <Link key={l.labelEn} href={l.href} className="text-sm text-white/60 hover:text-white transition-colors duration-200 min-h-[32px] flex items-center">
                    <span>{l.label}</span>
                  </Link>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/30 mb-3">सम्पर्क</p>
              <div className="flex flex-col gap-2">
                <a href="mailto:hello@swadlink.com" className="flex items-center gap-1.5 text-sm text-white/60 hover:text-white transition-colors duration-200 min-h-[32px]">
                  <Mail size={13} /> hello@swadlink.com
                </a>
                <a href="tel:+9779800000000" className="flex items-center gap-1.5 text-sm text-white/60 hover:text-white transition-colors duration-200 min-h-[32px]">
                  <Phone size={13} /> +977 98XX XXX XXX
                </a>
                <Link href="/pricing" className="flex items-center gap-1.5 text-sm text-[#F59E0B] hover:text-[#D97706] transition-colors duration-200 font-semibold min-h-[32px]">
                  निःशुल्क सुरु गर्नुहोस् <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-white/30">© 2026 Swad Link. सर्वाधिकार सुरक्षित।</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/20">
            <span>नेपालको आधुनिक क्याफे उद्योगको लागि बनाइएको।</span>
            <span className="hidden sm:inline">·</span>
            <Link href="/privacy" className="hover:text-white/50 transition-colors">गोपनीयता</Link>
            <span className="hidden sm:inline">·</span>
            <Link href="/terms" className="hover:text-white/50 transition-colors">सर्तहरू</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
