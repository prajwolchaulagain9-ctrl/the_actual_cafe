'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Gift, MapPin, MessageSquare, ReceiptText, Star, Store, Coffee, ChevronRight } from 'lucide-react';
import { getCafeProfile, type CafeProfile } from '@/lib/services/cafeService';
import { getMe } from '@/lib/services/authService';
import { LoadingSkeleton } from '@/components/shared';
import CustomerAccountNav from '@/components/customer/CustomerAccountNav';
import MyStreak from '@/components/customer/MyStreak';
import { useCartStore } from '@/store/cartStore';
import api from '@/lib/api';
import { clearScanSession, getScanSession } from '@/lib/qrSession';

export default function CustomerDashboardPage() {
  const [cafe, setCafe] = useState<CafeProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const { lastOrderId } = useCartStore();

  useEffect(() => {
    Promise.all([
      getCafeProfile().catch(() => null),
      getMe()
        .then(async (user) => {
          if (user.role !== 'customer') return null;
          const qrSession = getScanSession();
          if (qrSession) {
            await api.post('/scans/record', { qr_token: qrSession.qrToken, table_id: qrSession.tableId });
            clearScanSession();
          }
          return user.name;
        })
        .catch(() => null),
    ])
      .then(([profile, name]) => {
        setCafe(profile);
        setCustomerName(name);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-paper font-jakarta pb-10">
      {/* ── HERO SECTION ─────────────────────────────────────────────────── */}
      <section className="relative min-h-[50vh] md:min-h-[45vh] lg:min-h-[40vh] px-5 pt-8 pb-16 flex flex-col justify-between overflow-hidden rounded-b-[40px] shadow-2xl">
        <Image
          src={cafe?.image_url || 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=1600'}
          alt="Cafe interior"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/80" />
        
        <div className="relative z-10 max-w-5xl mx-auto w-full text-white">
          {/* HEADER */}
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-4 py-2 rounded-pill border border-white/20 shadow-sm">
              <div className="w-8 h-8 bg-saffron rounded-full flex items-center justify-center font-bold shadow-md shrink-0">
                <Coffee size={16} className="text-white" />
              </div>
              <span className="font-fraunces font-bold text-base md:text-lg tracking-wide uppercase truncate max-w-[120px] sm:max-w-none">
                {cafe?.name || 'The Artisan Roastery'}
              </span>
            </div>
            <CustomerAccountNav customerName={customerName} lastOrderId={lastOrderId} tone="dark" />
          </div>

          {/* WELCOME TEXT */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-16 md:mt-24"
          >
            <h1 className="font-fraunces text-5xl md:text-6xl lg:text-7xl font-bold leading-tight max-w-3xl drop-shadow-xl">
              {customerName ? `Welcome back, ${customerName.split(' ')[0]}.` : 'Welcome to our cafe.'}
            </h1>
            <p className="mt-4 max-w-xl text-white/90 text-lg md:text-xl font-dm-sans leading-relaxed drop-shadow-md">
              Order your favorites, earn loyalty rewards, and enjoy the perfect brew.
            </p>
          </motion.div>
        </div>
      </section>

      {/* ── MAIN ACTIONS ─────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-5 -mt-12 md:-mt-16 relative z-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-10">
          <Link href="/customer/menu" className="group relative overflow-hidden rounded-3xl bg-saffron shadow-xl hover:shadow-2xl transition-all hover:-translate-y-1 p-8 flex flex-col justify-end min-h-[200px]">
            <div className="absolute inset-0 bg-gradient-to-br from-saffron-dark to-saffron opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="relative z-10">
              <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mb-4 border border-white/30 group-hover:scale-110 transition-transform duration-300">
                <Store size={28} className="text-white" />
              </div>
              <h3 className="font-fraunces text-3xl font-bold text-white mb-2">Order Now</h3>
              <p className="text-white/80 font-medium flex items-center gap-2">
                Browse our full menu <ChevronRight size={16} />
              </p>
            </div>
          </Link>

          <Link href="/customer/orders" className="group relative overflow-hidden rounded-3xl bg-paper border border-border shadow-md hover:shadow-xl transition-all hover:-translate-y-1 p-8 flex flex-col justify-end min-h-[200px]">
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
              <ReceiptText size={120} className="text-saffron" />
            </div>
            <div className="relative z-10">
              <div className="w-14 h-14 bg-saffron-light rounded-2xl flex items-center justify-center mb-4 text-saffron group-hover:scale-110 transition-transform duration-300">
                <ReceiptText size={28} />
              </div>
              <h3 className="font-fraunces text-3xl font-bold text-ink mb-2">Order History</h3>
              <p className="text-ink-soft font-medium flex items-center gap-2 group-hover:text-saffron transition-colors">
                View your past orders <ChevronRight size={16} />
              </p>
            </div>
          </Link>
        </div>

        {/* ── QUICK LINKS ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
          {[
            { href: '/customer/orders', icon: ReceiptText, label: 'Order History', color: 'text-saffron', bg: 'bg-saffron-light' },
            { href: '/customer/menu', icon: MessageSquare, label: 'Leave a Review', color: 'text-forest', bg: 'bg-forest-light' },
            { href: '/customer/loyalty', icon: Gift, label: 'My Rewards', color: 'text-crimson', bg: 'bg-crimson-light' },
            { href: '/customer/menu', icon: Star, label: 'Favorites', color: 'text-turmeric', bg: 'bg-turmeric-light' },
          ].map((item, i) => (
            <Link key={i} href={item.href} className="bg-paper rounded-2xl p-5 border border-border shadow-sm hover:shadow-md transition-all flex flex-col items-center text-center group">
              <div className={`w-12 h-12 rounded-full ${item.bg} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300`}>
                <item.icon size={20} className={item.color} />
              </div>
              <span className="font-bold text-sm text-ink group-hover:text-saffron transition-colors">{item.label}</span>
            </Link>
          ))}
        </div>

        {/* ── MY STREAK ───────────────────────────────────────────────────── */}
        <MyStreak />

        {/* ── CAFE INFO ───────────────────────────────────────────────────── */}
        {loading ? (
          <LoadingSkeleton variant="card" />
        ) : (
          <div className="bg-paper rounded-3xl p-6 md:p-8 border border-border shadow-sm flex flex-col md:flex-row gap-8 items-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-saffron-light rounded-full blur-3xl opacity-30 -mr-20 -mt-20 pointer-events-none" />
            <div className="relative w-full md:w-1/3 h-48 md:h-full min-h-[200px] rounded-2xl overflow-hidden shadow-inner">
              <Image
                src={cafe?.image_url || 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&q=80&w=900'}
                alt={cafe?.name || 'Cafe'}
                fill
                sizes="(min-width: 768px) 33vw, 100vw"
                className="object-cover hover:scale-105 transition-transform duration-700"
              />
            </div>
            <div className="w-full md:w-2/3 relative z-10">
              <span className="text-saffron text-xs font-bold uppercase tracking-widest mb-2 block">About Us</span>
              <h3 className="font-fraunces text-3xl font-bold text-ink mb-3">{cafe?.name || 'The Artisan Roastery'}</h3>
              
              {cafe?.description ? (
                <p className="text-ink-soft text-base leading-relaxed mb-6 font-dm-sans">{cafe.description}</p>
              ) : (
                <p className="text-ink-soft text-base leading-relaxed mb-6 font-dm-sans">
                  We are passionate about serving the finest coffee and delicious fresh bakes. Enjoy our warm and cozy atmosphere while you savor every bite and sip.
                </p>
              )}
              
              {cafe?.address && (
                <div className="flex items-center gap-3 text-sm text-ink font-medium bg-paper-dark w-max px-4 py-2 rounded-pill mb-6">
                  <MapPin size={16} className="text-saffron" /> 
                  {cafe.address}
                </div>
              )}
              
              <Link href="/customer/menu" className="inline-flex min-h-12 items-center px-6 rounded-pill bg-ink text-white text-sm font-bold hover:bg-saffron transition-colors shadow-md">
                Explore Menu
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
