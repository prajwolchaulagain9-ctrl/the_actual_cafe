'use client';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { MapPin } from 'lucide-react';
import { ThemeToggle } from '@/components/shared';
import { useCartStore } from '@/store/cartStore';

export default function LandingPage() {
  const router = useRouter();
  const { cafeId, tableId, qrToken } = useCartStore();
  
  const featured = [
    { name: 'Everest Cappuccino', price: 250, img: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=200' },
    { name: 'Nepali Momo Set', price: 350, img: 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&q=80&w=200' },
    { name: 'Himalayan Tea', price: 150, img: 'https://images.unsplash.com/photo-1564890369478-c89ca6d9cde9?auto=format&fit=crop&q=80&w=200' }
  ];

  return (
    <div className="min-h-[100dvh] w-full flex flex-col relative overflow-hidden bg-paper">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
        className="relative flex-1 w-full min-h-[50dvh]"
      >
        <Image 
          src="https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=600" 
          alt="Cafe Interior"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-overlay/95 via-overlay/50 to-overlay/20" />
        
        <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
          <div className="bg-white/20 backdrop-blur-md border border-white/30 text-white px-3 py-1.5 rounded-pill flex items-center gap-1.5 text-xs font-semibold shadow-sm">
            <MapPin size={14} /> T-05
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        <div className="absolute bottom-10 left-0 right-0 px-6 flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-saffron rounded-full border-2 border-white flex items-center justify-center mb-3 shadow-lg">
            <span className="text-white font-fraunces text-2xl font-bold">CP</span>
          </div>
          <h1 className="text-white font-fraunces text-3xl font-semibold tracking-wide shadow-black/50 drop-shadow-md">SwadSync</h1>
          <p className="text-white/90 font-devanagari text-[16px] mt-1 shadow-black/50 drop-shadow-md">स्वाद-सिंक</p>
        </div>
      </motion.div>

      <motion.div 
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 25, delay: 0.2 }}
        className="shrink-0 bg-paper rounded-t-3xl -mt-6 z-10 p-6 flex flex-col pt-8 relative shadow-[0_-8px_30px_rgba(0,0,0,0.12)]"
      >
        <div className="flex justify-between items-start mb-6">
          <h2 className="font-fraunces text-[26px] text-ink italic leading-tight max-w-[220px]">What are you having today?</h2>
          <div className="flex items-center bg-paper-dark rounded-pill p-1 shrink-0">
            <div className="bg-white text-ink text-[10px] font-bold px-3 py-1.5 rounded-pill shadow-sm">EN</div>
            <div className="text-ink-soft text-[10px] font-bold px-3 py-1.5 font-devanagari">नेपा</div>
          </div>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-6 snap-x snap-mandatory hide-scrollbar -mx-6 px-6">
          {featured.map((item, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 + (i * 0.1) }}
              className="snap-start flex flex-col items-center w-[100px] shrink-0"
            >
              <div className="relative w-20 h-20 shrink-0 mb-3">
                <Image src={item.img} alt={item.name} fill sizes="80px" className="rounded-full object-cover shadow-sm border border-border/50" />
              </div>
              <p className="text-center font-dm-sans text-xs font-medium text-ink leading-tight line-clamp-2 mb-1.5">{item.name}</p>
              <span className="text-[11px] font-bold text-saffron">₨ {item.price}</span>
            </motion.div>
          ))}
        </div>

        <div className="mt-2 pb-safe flex flex-col gap-3">
          <button 
            onClick={() => {
              if (!cafeId) {
                router.push('/customer/dashboard#cafes');
                return;
              }
              if (tableId) {
                const params = qrToken ? `?qr=${encodeURIComponent(qrToken)}` : '';
                router.push(`/customer/cafes/${cafeId}/tables/${tableId}/menu${params}`);
                return;
              }
              router.push(`/customer/cafes/${cafeId}/menu`);
            }}
            className="w-full h-[56px] bg-saffron text-white rounded-xl font-fraunces text-[17px] shadow-elevated active:bg-saffron-dark transition-colors flex items-center justify-center gap-2"
          >
            Browse Full Menu <span>→</span>
          </button>
          <p className="text-center text-[11px] text-ink-soft mt-3">Free Wi-Fi available · Open until 10 PM</p>
        </div>
      </motion.div>
    </div>
  );
}
