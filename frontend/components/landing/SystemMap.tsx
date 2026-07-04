'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Building2, ChefHat, MonitorCog, ScanLine, ShieldCheck } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const AREAS = [
  {
    icon: ScanLine,
    title: 'Public and customer entry',
    color: '#3B82F6',
    pages: ['/request-cafe', '/qr-gate', '/qr/[token]', '/menu', '/menu/track/[id]'],
    text: 'Cafes request access. Customers scan, browse, order, and track from mobile pages.',
  },
  {
    icon: Building2,
    title: 'Owner and cafe admin',
    color: '#92400E',
    pages: ['/owner/dashboard', '/owner/menu', '/owner/tables', '/owner/cafes', '/admin/dashboard'],
    text: 'Owners configure the cafe, manage operations, and control plan-gated modules.',
  },
  {
    icon: ChefHat,
    title: 'Staff execution',
    color: '#F97316',
    pages: ['/staff/pos', '/staff/kitchen', '/staff/orders', '/staff/cashier'],
    text: 'Role-specific pages keep waiters, kitchen staff, and cashiers focused on service.',
  },
  {
    icon: MonitorCog,
    title: 'Customer account area',
    color: '#15803D',
    pages: ['/customer/dashboard', '/customer/orders', '/customer/loyalty', '/customer/menu'],
    text: 'Logged-in customers can return, track orders, and use loyalty features.',
  },
  {
    icon: ShieldCheck,
    title: 'Platform control',
    color: '#7C3AED',
    pages: ['/super-admin/dashboard', '/super-admin/cafes', '/super-admin/subscriptions', '/super-admin/users'],
    text: 'Platform admins approve cafes, recharge subscriptions, inspect users, and monitor activity.',
  },
];

export default function SystemMap() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="system-map" className="bg-[#FBF1DF] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: EASE }} className="max-w-2xl mb-12">
          <span className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">Multi-page system</span>
          <h2 className="text-4xl md:text-5xl font-satoshi font-bold text-[#111111] tracking-tight mb-4">
            Every role gets a focused place to work.
          </h2>
          <p className="text-[#6B4220] font-satoshi leading-relaxed">
            The public site now reflects the real product architecture: separate page families for acquisition, customer ordering, cafe operations, staff work, and platform administration.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {AREAS.map((area, index) => {
            const Icon = area.icon;
            return (
              <motion.div
                key={area.title}
                initial={{ opacity: 0, y: 32 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.65, ease: EASE, delay: index * 0.08 }}
                className="bg-white border border-[#F0E3CC] rounded-2xl p-5 flex flex-col min-h-[300px]"
              >
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: `${area.color}16` }}>
                  <Icon size={21} style={{ color: area.color }} />
                </div>
                <h3 className="font-satoshi text-base font-bold text-[#111111] mb-2">{area.title}</h3>
                <p className="text-sm text-[#6B4220] leading-relaxed mb-4">{area.text}</p>
                <div className="mt-auto flex flex-col gap-1.5">
                  {area.pages.map((page) => (
                    <span key={page} className="font-mono text-[11px] text-[#44260F] bg-[#FBF1DF] border border-[#F0E3CC] rounded-lg px-2 py-1 truncate">
                      {page}
                    </span>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}