'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { QrCode, ChefHat, Users, BarChart3, UserCircle, GitBranch, Globe, Bell } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const FEATURES = [
  {
    icon: QrCode,
    title: 'QR Table Ordering',
    description: 'Guests scan, browse, and order from their own phone. No app download, no waiting for staff.',
    color: 'text-[#92400E]',
    bg: 'bg-[#FEF0D8]',
    border: 'border-[#F6D9A8]',
  },
  {
    icon: ChefHat,
    title: 'Kitchen Display',
    description: 'Orders land on the kitchen screen the moment they\'re placed. Staff mark items cooking or ready.',
    color: 'text-[#0F766E]',
    bg: 'bg-[#CCFBF1]',
    border: 'border-[#99F6E4]',
  },
  {
    icon: Users,
    title: 'Staff Management',
    description: 'Create roles, set permissions, and manage your whole team from one dashboard.',
    color: 'text-[#1D4ED8]',
    bg: 'bg-[#EFF6FF]',
    border: 'border-[#BFDBFE]',
  },
  {
    icon: BarChart3,
    title: 'Real-time Analytics',
    description: 'Revenue, popular items, peak hours, and table turnover — updated live as orders come in.',
    color: 'text-[#7C3AED]',
    bg: 'bg-[#F5F3FF]',
    border: 'border-[#DDD6FE]',
  },
  {
    icon: UserCircle,
    title: 'Customer Accounts',
    description: 'Loyalty points, order history, and favourites — gives customers a reason to come back.',
    color: 'text-[#B45309]',
    bg: 'bg-[#FFFBEB]',
    border: 'border-[#FDE68A]',
  },
  {
    icon: Globe,
    title: 'Nepali & English',
    description: 'Display your entire menu in Nepali, English, or both — customers switch per preference.',
    color: 'text-[#0369A1]',
    bg: 'bg-[#F0F9FF]',
    border: 'border-[#BAE6FD]',
  },
  {
    icon: Bell,
    title: 'Waiter Calls',
    description: 'Customers ring for assistance from the table. Staff get an instant on-screen alert.',
    color: 'text-[#BE185D]',
    bg: 'bg-[#FDF2F8]',
    border: 'border-[#FBCFE8]',
  },
  {
    icon: GitBranch,
    title: 'Multi-Branch',
    description: 'Run multiple locations from one account. Branch-level menus, staff, and reports.',
    color: 'text-[#15803D]',
    bg: 'bg-[#F0FDF4]',
    border: 'border-[#BBF7D0]',
  },
];

export default function Features() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <section ref={ref} id="features" className="py-24 md:py-32 bg-white">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-center mb-16"
        >
          <span className="inline-block px-3 py-1.5 rounded-full bg-[#92400E]/8 border border-[#92400E]/15 text-[#92400E] text-xs font-semibold mb-5">
            Everything included
          </span>
          <h2 className="font-fraunces text-3xl md:text-4xl lg:text-5xl font-bold text-[#1C0F05] tracking-tight">
            Everything your café needs
          </h2>
          <p className="mt-4 text-[#6B4220] text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
            From the moment a guest scans their table QR to the end-of-day report — one platform handles it all.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.06, ease: EASE }}
              className={`group p-5 rounded-2xl border ${feature.border} bg-white hover:shadow-lg hover:shadow-[#44260F]/6 hover:-translate-y-0.5 transition-all duration-200 cursor-default`}
            >
              <div className={`w-10 h-10 rounded-xl ${feature.bg} border ${feature.border} flex items-center justify-center mb-4`}>
                <feature.icon size={18} className={feature.color} />
              </div>
              <h3 className="font-semibold text-[#1C0F05] text-sm mb-1.5">{feature.title}</h3>
              <p className="text-[#6B4220] text-xs leading-relaxed">{feature.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
