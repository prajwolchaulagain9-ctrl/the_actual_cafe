'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ChefHat, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen w-full bg-paper flex flex-col items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col items-center text-center max-w-sm"
      >
        <div className="text-7xl mb-6 select-none bg-paper-dark w-28 h-28 flex items-center justify-center rounded-full shadow-inner">
          <ChefHat size={48} className="text-saffron" />
        </div>

        <h1 className="font-fraunces text-6xl text-ink mb-2">404</h1>
        <p className="text-ink-soft text-base mb-8 max-w-xs">
          This page isn&apos;t on the menu. Let&apos;s get you back to the table.
        </p>

        <Link
          href="/"
          className="inline-flex items-center gap-2 bg-saffron text-white px-6 py-3 rounded-pill font-semibold text-sm hover:bg-saffron-dark shadow-card transition-colors"
        >
          <ArrowLeft size={16} />
          Go home
        </Link>
      </motion.div>
    </div>
  );
}
