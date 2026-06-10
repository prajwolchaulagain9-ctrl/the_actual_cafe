'use client';

import { useEffect, useState } from 'react';
import Cookies from 'js-cookie';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { LogIn, MapPin, ShieldCheck, Star, Store, UserRound } from 'lucide-react';
import { listCafes, type CafePublic } from '@/lib/services/cafeService';
import { getMe } from '@/lib/services/authService';
import { EmptyState, LoadingSkeleton } from '@/components/shared';

export default function CustomerDashboardPage() {
  const [cafes, setCafes] = useState<CafePublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [customerName, setCustomerName] = useState<string | null>(null);

  useEffect(() => {
    const loadCustomerName = () => {
      if (!Cookies.get('access_token')) return Promise.resolve(null);
      return getMe()
        .then((user) => (user.role === 'customer' ? user.name : null))
        .catch(() => null);
    };

    Promise.all([
      listCafes(),
      loadCustomerName(),
    ])
      .then(([rows, name]) => {
        setCafes(rows);
        setCustomerName(name);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-paper">
      <section className="relative min-h-[44vh] px-4 pt-5 pb-8 flex flex-col justify-end overflow-hidden">
        <Image
          src="https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=1600"
          alt="Cafe tables and counter"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-overlay via-overlay/50 to-overlay/10" />
        <div className="relative z-10 max-w-5xl mx-auto w-full text-white">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-saffron rounded-lg flex items-center justify-center font-bold">CP</div>
              <span className="font-jakarta font-bold">SwadSync</span>
            </div>
            {customerName ? (
              <div className="min-h-11 max-w-[48vw] px-4 rounded-lg bg-white/15 border border-white/25 backdrop-blur-md flex items-center gap-2 text-sm font-semibold">
                <UserRound size={16} className="shrink-0" />
                <span className="truncate">{customerName}</span>
              </div>
            ) : (
              <Link href="/auth/login" className="min-h-11 px-4 rounded-lg bg-white/15 border border-white/25 backdrop-blur-md flex items-center gap-2 text-sm font-semibold">
                <LogIn size={16} /> Sign in
              </Link>
            )}
          </div>
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            <h1 className="font-fraunces text-4xl md:text-5xl font-semibold leading-tight max-w-2xl">Order from your cafe, earn rewards, and leave reviews.</h1>
            <p className="mt-3 max-w-xl text-white/85 text-base md:text-lg">Choose a cafe below or scan a table QR to open a table-aware menu.</p>
          </motion.div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 py-6 md:py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
          {[
            { icon: Store, label: 'Multi-cafe menus' },
            { icon: ShieldCheck, label: 'Login for loyalty points' },
            { icon: Star, label: 'Visible customer reviews' },
          ].map((item) => (
            <div key={item.label} className="bg-white border border-border rounded-lg p-4 flex items-center gap-3">
              <item.icon size={20} className="text-forest" />
              <span className="text-sm font-semibold text-ink">{item.label}</span>
            </div>
          ))}
        </div>

        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="font-jakarta text-xl font-bold text-ink">Choose a cafe</h2>
            <p className="text-sm text-ink-soft">Menus, rewards, and reviews are scoped to each cafe.</p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <LoadingSkeleton variant="card" />
            <LoadingSkeleton variant="card" />
          </div>
        ) : cafes.length === 0 ? (
          <EmptyState icon="CP" title="No cafes are available" subtitle="Please check back later." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cafes.map((cafe) => (
              <Link key={cafe.id} href={`/customer/cafes/${cafe.id}/menu`} className="group bg-white border border-border rounded-lg overflow-hidden shadow-card hover:shadow-elevated transition-shadow">
                <div className="relative h-40 bg-paper-dark">
                  <Image
                    src={cafe.image_url || 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&q=80&w=900'}
                    alt={cafe.name}
                    fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-4">
                  <h3 className="font-fraunces text-xl font-semibold text-ink group-hover:text-saffron transition-colors">{cafe.name}</h3>
                  {cafe.address && (
                    <p className="mt-2 text-sm text-ink-soft flex items-center gap-2">
                      <MapPin size={15} /> {cafe.address}
                    </p>
                  )}
                  {cafe.description && <p className="mt-2 text-sm text-ink-soft line-clamp-2">{cafe.description}</p>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
