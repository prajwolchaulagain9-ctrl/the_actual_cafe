'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/shared';
import { Mail, ArrowRight } from 'lucide-react';

const LINKS = [
  { label: 'Features', href: '/features' },
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Quote details', href: '/pricing' },
  { label: 'Request quote', href: '/pricing' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
];

export default function Footer() {
  return (
    <footer style={{ background: '#1C1208' }} className="text-white/70">
      <div className="max-w-7xl mx-auto px-5 md:px-10 pt-14 pb-8">
        <div className="flex flex-col md:flex-row items-start justify-between gap-10 mb-10">
          {/* Brand */}
          <div className="max-w-xs">
            <BrandLogo size="sm" className="mb-4 brightness-0 invert opacity-90" />
            <p className="text-sm font-jakarta text-white/50 leading-relaxed">
              QR ordering, cafe operations, staff workflows, customer accounts, and reporting — in one connected system.
            </p>
          </div>

          {/* Links */}
          <div className="flex flex-wrap gap-x-10 gap-y-6">
            <div>
              <p className="text-[11px] font-jakarta font-bold uppercase tracking-[0.12em] text-white/30 mb-3">Product</p>
              <div className="flex flex-col gap-2">
                {LINKS.map((l) => (
                  <Link key={l.label} href={l.href} className="text-sm font-jakarta text-white/60 hover:text-white transition-colors duration-200">
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[11px] font-jakarta font-bold uppercase tracking-[0.12em] text-white/30 mb-3">Contact</p>
              <div className="flex flex-col gap-2">
                <a href="mailto:hello@swadlink.com" className="flex items-center gap-1.5 text-sm font-jakarta text-white/60 hover:text-white transition-colors duration-200">
                  <Mail size={13} /> hello@swadlink.com
                </a>
                <Link href="/pricing" className="flex items-center gap-1.5 text-sm font-jakarta text-[#F59E0B] hover:text-[#D97706] transition-colors duration-200 font-semibold">
                  Request quote <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs font-jakarta text-white/30">© 2026 Swad Link. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-jakarta text-white/20">
            <span>Built for Nepal&apos;s modern cafe industry.</span>
            <span className="hidden sm:inline">·</span>
            <Link href="/privacy" className="hover:text-white/50 transition-colors">Privacy Policy</Link>
            <span className="hidden sm:inline">·</span>
            <Link href="/terms" className="hover:text-white/50 transition-colors">Terms &amp; Conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
