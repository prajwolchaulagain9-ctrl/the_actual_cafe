'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/shared';
import { Mail, Phone } from 'lucide-react';

const PRODUCT_LINKS = [
  { label: 'Features', href: '/features' },
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Pricing', href: '/pricing' },
];

const COMPANY_LINKS = [
  { label: 'Contact', href: '/contact' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
];

export default function Footer() {
  return (
    <footer className="bg-ink text-white/70">
      <div className="max-w-6xl mx-auto px-5 md:px-10 pt-16 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div className="md:col-span-1">
            <BrandLogo href="/" size="sm" className="mb-4" />
            <p className="text-sm leading-relaxed text-white/50">
              The complete cafe management platform built for Nepal.
            </p>
          </div>

          {/* Product */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-4">Product</h4>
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
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-4">Company</h4>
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
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-4">Get in touch</h4>
            <ul className="space-y-2.5">
              <li>
                <a href="mailto:hello@swadlink.com" className="flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors">
                  <Mail size={14} />
                  hello@swadlink.com
                </a>
              </li>
              <li>
                <a href="tel:+9779800000000" className="flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors">
                  <Phone size={14} />
                  +977 980-0000000
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-white/40">
            &copy; {new Date().getFullYear()} Swad Link. All rights reserved.
          </p>
          <p className="text-xs text-white/40">
            Made with care in Nepal
          </p>
        </div>
      </div>
    </footer>
  );
}
