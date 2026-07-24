'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/shared';
import { Mail, Phone, ArrowRight } from 'lucide-react';

const PRODUCT_LINKS = [
  { label: 'Features', href: '/features' },
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Request Access', href: '/request-cafe' },
];

const COMPANY_LINKS = [
  { label: 'Contact', href: '/contact' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Service', href: '/terms' },
];

export default function Footer() {
  return (
    <footer className="bg-[#1C0F05] text-white/70">
      <div className="max-w-7xl mx-auto px-5 md:px-10 pt-16 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">

          {/* Brand */}
          <div className="md:col-span-1">
            <BrandLogo href="/" size="sm" className="mb-4" />
            <p className="text-sm leading-relaxed text-white/50 max-w-xs">
              The complete café management platform — built for Nepal&apos;s cafés from the ground up.
            </p>
            <Link
              href="/request-cafe"
              className="mt-5 inline-flex items-center gap-1.5 text-sm text-[#D4A574] hover:text-white font-medium transition-colors"
            >
              Request café access
              <ArrowRight size={13} />
            </Link>
          </div>

          {/* Product */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white/35 mb-4">Product</h4>
            <ul className="space-y-2.5">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-white/60 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white/35 mb-4">Company</h4>
            <ul className="space-y-2.5">
              {COMPANY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-white/60 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white/35 mb-4">Get in touch</h4>
            <ul className="space-y-3">
              <li>
                <a
                  href="mailto:hello@swadlink.com"
                  className="flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors"
                >
                  <Mail size={14} className="shrink-0" />
                  hello@swadlink.com
                </a>
              </li>
              <li>
                <a
                  href="tel:+9779800000000"
                  className="flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors"
                >
                  <Phone size={14} className="shrink-0" />
                  +977 980-0000000
                </a>
              </li>
            </ul>
            <p className="mt-5 text-xs text-white/30 leading-relaxed">
              Support available in<br />Nepali &amp; English
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-white/8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-white/30">
            &copy; {new Date().getFullYear()} Swad Link. All rights reserved.
          </p>
          <p className="text-xs text-white/30">
            Made with care in Nepal 🇳🇵
          </p>
        </div>
      </div>
    </footer>
  );
}
