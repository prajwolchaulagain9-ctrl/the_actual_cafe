'use client';

import { motion, useInView } from 'framer-motion';
import { useRef, useEffect, useState } from 'react';
import { TrendingUp, ShoppingBag, Users, CreditCard, Clock } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1] as const;

const BAR_DATA = [55, 70, 45, 85, 60, 95, 72, 88, 65, 90, 78, 100];
const HOURS    = ['9a','10a','11a','12p','1p','2p','3p','4p','5p','6p','7p','8p'];

const ORDERS = [
  { table: '3', item: 'Americano × 2', amount: 'NRS 280', time: 'just now' },
  { table: '7', item: 'Croissant × 1', amount: 'NRS 180', time: '1 min ago' },
  { table: '1', item: 'Espresso × 3', amount: 'NRS 420', time: '2 min ago' },
  { table: '5', item: 'Latte × 2', amount: 'NRS 360', time: '3 min ago' },
];

function AnimatedBar({ height, delay, hour }: { height: number; delay: number; hour: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  return (
    <div ref={ref} className="flex flex-col items-center gap-1.5" style={{ flex: 1 }}>
      <div className="flex items-end w-full" style={{ height: 80 }}>
        <motion.div
          className="w-full rounded-t-md"
          style={{ background: 'linear-gradient(to top, #92400E, #B45309)' }}
          initial={{ height: 0 }}
          animate={inView ? { height: `${height}%` } : { height: 0 }}
          transition={{ duration: 0.9, ease: EASE, delay }}
        />
      </div>
      <span className="text-[10px] text-[#6B4220] font-satoshi">{hour}</span>
    </div>
  );
}

export default function Dashboard() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-100px' });
  const [orderIdx, setOrderIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setOrderIdx(i => (i + 1) % ORDERS.length), 3000);
    return () => clearInterval(t);
  }, []);

  return (
    <section id="dashboard" className="bg-[#FFFBF3] py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        {/* Header */}
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
          className="max-w-xl mb-12"
        >
          <span className="inline-block text-xs font-satoshi font-bold uppercase tracking-[0.15em] text-[#92400E] mb-4">
            System preview
          </span>
          <h2 className="text-4xl md:text-5xl font-satoshi font-bold text-[#111111] tracking-tight mb-4">
            Owner, staff, customer,<br />and platform views.
          </h2>
          <p className="text-[#6B4220] font-satoshi leading-relaxed">
            Today&apos;s revenue, best-selling items, peak hours, and payment breakdown — updated live. No spreadsheets, no exports.
          </p>
        </motion.div>

        {/* Dashboard card */}
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 1, ease: EASE, delay: 0.2 }}
          className="bg-white rounded-3xl overflow-hidden shadow-2xl shadow-[#92400E]/10 border border-[#F0E3CC]"
        >
          {/* Title bar */}
          <div className="flex items-center gap-2 px-6 py-4 border-b border-[#F0E3CC] bg-[#FBF1DF]/50">
            <span className="w-3 h-3 rounded-full bg-red-500/70" />
            <span className="w-3 h-3 rounded-full bg-yellow-500/70" />
            <span className="w-3 h-3 rounded-full bg-green-500/70" />
            <span className="ml-3 text-xs font-satoshi text-[#6B4220]">Swad Link — Connected portals</span>
            <span className="ml-auto flex items-center gap-1.5 text-xs font-satoshi text-[#15803D]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803D] animate-pulse" />
              Live
            </span>
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left — stats + bar chart */}
            <div className="lg:col-span-2 flex flex-col gap-5">
              {/* Stat tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { icon: TrendingUp, label: "Owner revenue", value: 'NRS 24,850', change: '+18%', color: '#92400E' },
                  { icon: ShoppingBag, label: 'Staff order queue',   value: '89',        change: '+12%', color: '#3B82F6' },
                  { icon: Users,       label: 'QR tables',  value: '11 / 16',   change: null,   color: '#15803D' },
                  { icon: CreditCard,  label: 'Avg bill',      value: 'NRS 279',   change: '+4%',  color: '#8B5CF6' },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.label} className="bg-[#FBF1DF]/40 rounded-2xl p-4 border border-[#F0E3CC]">
                      <Icon size={16} style={{ color: stat.color }} className="mb-2" />
                      <p className="text-[11px] font-satoshi text-[#6B4220] mb-1">{stat.label}</p>
                      <p className="text-lg font-satoshi font-bold text-[#111111] leading-none">{stat.value}</p>
                      {stat.change && (
                        <p className="text-[10px] font-satoshi text-[#15803D] mt-1">{stat.change} vs yesterday</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bar chart */}
              <div className="bg-[#FBF1DF]/40 rounded-2xl p-5 border border-[#F0E3CC]">
                <p className="text-xs font-satoshi font-semibold text-[#6B4220] mb-4 flex items-center gap-2">
                  <Clock size={12} /> Hourly traffic
                </p>
                <div className="flex items-end gap-1.5">
                  {BAR_DATA.map((h, i) => (
                    <AnimatedBar key={i} height={h} delay={0.4 + i * 0.05} hour={HOURS[i]} />
                  ))}
                </div>
              </div>
            </div>

            {/* Right — live orders */}
            <div className="flex flex-col gap-3">
              <p className="text-xs font-satoshi font-semibold text-[#6B4220] uppercase tracking-widest">Staff order queue</p>
              {ORDERS.map((o, i) => (
                <motion.div
                  key={i}
                  animate={{ opacity: orderIdx === i ? 1 : 0.5, scale: orderIdx === i ? 1.02 : 1 }}
                  transition={{ duration: 0.4 }}
                  className="bg-[#FBF1DF]/40 border border-[#F0E3CC] rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-satoshi font-semibold text-[#111111]">Table {o.table}</span>
                    <span className={`text-xs font-satoshi font-bold ${orderIdx === i ? 'text-[#92400E]' : 'text-[#6B4220]'}`}>{o.amount}</span>
                  </div>
                  <p className="text-[11px] font-satoshi text-[#6B4220]">{o.item}</p>
                  <p className="text-[10px] font-satoshi text-[#6B4220] mt-1">{o.time}</p>
                </motion.div>
              ))}

              {/* Payment breakdown */}
              <div className="bg-[#FBF1DF]/40 border border-[#F0E3CC] rounded-2xl p-4 mt-auto">
                <p className="text-[10px] font-satoshi text-[#6B4220] uppercase tracking-widest mb-3">Operations mix</p>
                {[
                  { label: 'Cash', pct: 45, color: '#92400E' },
                  { label: 'eSewa', pct: 35, color: '#15803D' },
                  { label: 'Card',  pct: 20, color: '#3B82F6' },
                ].map((p) => (
                  <div key={p.label} className="mb-2">
                    <div className="flex justify-between text-[10px] font-satoshi text-[#6B4220] mb-1">
                      <span>{p.label}</span><span>{p.pct}%</span>
                    </div>
                    <div className="h-1.5 bg-[#F0E3CC] rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: p.color }}
                        initial={{ width: 0 }}
                        animate={inView ? { width: `${p.pct}%` } : {}}
                        transition={{ duration: 1, ease: EASE, delay: 0.6 }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
