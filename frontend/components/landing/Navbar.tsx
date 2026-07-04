'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Scan } from 'lucide-react';
import Link from 'next/link';
import { useState, useEffect } from 'react';

const NAV = [
  { label: 'Features', href: '/features' },
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'System map', href: '/#system-map' },
  { label: 'Contact', href: '/#contact' },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);

  return (
    <>
      <motion.header
        initial={{ y: -72, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'backdrop-blur-xl bg-white/90 border-b border-[#F0E3CC] shadow-sm'
            : 'bg-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-5 md:px-10 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-[#92400E] flex items-center justify-center text-white font-bold text-xs shadow-md shadow-[#92400E]/20 font-satoshi">
              SL
            </div>
            <span className="font-satoshi font-bold text-[#44260F] text-lg tracking-tight">Swad Link</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
            {NAV.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="px-4 py-2 text-sm font-medium text-[#6B4220] hover:text-[#44260F] rounded-lg hover:bg-[#FBEAD7]/50 transition-all duration-200 font-satoshi"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/qr-gate"
              className="hidden sm:flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#92400E]/20 bg-[#FBEAD7]/50 text-[#92400E] text-sm font-semibold hover:bg-[#FBEAD7] transition-all duration-200 font-satoshi"
            >
              <Scan size={14} />
              I&apos;m at a cafe
            </Link>
            <motion.a
              href="/request-cafe"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className="hidden sm:flex px-5 py-2.5 rounded-full bg-[#44260F] text-white text-sm font-semibold hover:bg-[#2A1A0E] transition-colors font-satoshi shadow-md shadow-[#44260F]/20"
            >
              Request cafe
            </motion.a>
            <button
              onClick={() => setOpen(!open)}
              className="md:hidden p-2 rounded-lg hover:bg-[#FBEAD7]/50 text-[#44260F] transition-colors"
              aria-label="Toggle menu"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                {open
                  ? <path fillRule="evenodd" clipRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" />
                  : <path fillRule="evenodd" clipRule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" />
                }
              </svg>
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="fixed top-16 left-0 right-0 z-40 bg-[#FFFBF3]/95 backdrop-blur-xl border-b border-[#F0E3CC] shadow-xl px-5 py-4 flex flex-col gap-1 md:hidden"
          >
            {NAV.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setOpen(false)}
                className="px-4 py-3 text-sm font-medium text-[#6B4220] hover:text-[#44260F] hover:bg-[#FBEAD7]/50 rounded-lg transition-all font-satoshi"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 border-t border-[#F0E3CC] flex flex-col gap-2 mt-1">
              <Link href="/qr-gate" onClick={() => setOpen(false)}
                className="flex items-center gap-2 px-4 py-3 rounded-full border border-[#92400E]/30 bg-[#FBEAD7]/50 text-[#92400E] text-sm font-semibold font-satoshi">
                <Scan size={14} />I&apos;m at a cafe
              </Link>
              <Link href="/request-cafe" onClick={() => setOpen(false)}
                className="flex items-center justify-center px-4 py-3 rounded-full bg-[#44260F] text-white text-sm font-semibold font-satoshi shadow-md">
                Request cafe
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}