'use client';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { ThemeToggle } from '@/components/shared';
import { useCartStore } from '@/store/cartStore';
import { getPublicMenu, type CafePublicMenu } from '@/lib/services/cafeService';
import { normalizeCustomerTheme, customerThemeStyle, customerThemeFontClass } from '@/lib/customerTheme';

export default function LandingPage() {
  const router = useRouter();
  const { tableId, qrToken } = useCartStore();
  const [data, setData] = useState<CafePublicMenu | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getPublicMenu(tableId || undefined)
      .then((menu) => {
        if (!cancelled) setData(menu);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [tableId]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] w-full flex items-center justify-center bg-paper">
        <Loader2 size={28} className="animate-spin text-saffron" />
      </div>
    );
  }

  const theme = normalizeCustomerTheme(data?.cafe?.customer_theme);
  
  // Get specials or fallback to just first 4 items
  const featured = data?.items?.filter(i => i.is_special_active || i.is_todays_special).slice(0, 4) || [];
  const displayItems = featured.length > 0 ? featured : (data?.items?.slice(0, 4) || []);

  const heroImage = data?.cafe?.image_url || "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=600";
  const cafeName = data?.cafe?.name || theme.menu_label || "Our Cafe";

  return (
    <div className={`min-h-[100dvh] w-full flex flex-col relative overflow-hidden ${customerThemeFontClass(theme.font)}`} style={{ ...customerThemeStyle(theme), backgroundColor: 'var(--customer-background)' }}>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
        className="relative flex-1 w-full min-h-[50dvh]"
      >
        <Image 
          src={heroImage} 
          alt={cafeName}
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-black/20" />
        
        <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
          {data?.table && (
            <div className="bg-white/20 backdrop-blur-md border border-white/30 text-white px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold shadow-sm">
              <MapPin size={14} /> {data.table.name}
            </div>
          )}
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        <div className="absolute bottom-10 left-0 right-0 px-6 flex flex-col items-center text-center">
          {theme.show_logo_badge && data?.cafe?.logo_url ? (
            <div className="w-16 h-16 bg-white rounded-full border-2 border-white flex items-center justify-center mb-3 shadow-lg overflow-hidden">
               <Image src={data.cafe.logo_url} alt="Logo" width={64} height={64} className="object-contain" />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-full border-2 border-white flex items-center justify-center mb-3 shadow-lg" style={{ backgroundColor: 'var(--customer-primary)' }}>
              <span className="text-white font-fraunces text-2xl font-bold">{cafeName.substring(0, 2).toUpperCase()}</span>
            </div>
          )}
          
          <h1 className="text-white font-fraunces text-3xl font-semibold tracking-wide shadow-black/50 drop-shadow-md">
            {theme.hero_title || cafeName}
          </h1>
          <p className="text-white/90 text-[16px] mt-1 shadow-black/50 drop-shadow-md max-w-sm line-clamp-2">
            {theme.hero_subtitle || 'Welcome to our cafe. Order directly from your table.'}
          </p>
        </div>
      </motion.div>

      <motion.div 
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 25, delay: 0.2 }}
        className="shrink-0 rounded-t-3xl -mt-6 z-10 p-6 flex flex-col pt-8 relative shadow-[0_-8px_30px_rgba(0,0,0,0.12)]"
        style={{ backgroundColor: 'var(--customer-surface)', color: 'var(--customer-text)' }}
      >
        <div className="flex justify-between items-start mb-6">
          <h2 className="font-fraunces text-[26px] italic leading-tight max-w-[220px]" style={{ color: 'var(--customer-text)' }}>
            What are you having today?
          </h2>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-6 snap-x snap-mandatory hide-scrollbar -mx-6 px-6">
          {displayItems.map((item, i) => (
            <motion.div 
              key={item.id || i}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 + (i * 0.1) }}
              className="snap-start flex flex-col items-center w-[100px] shrink-0"
            >
              <div className="relative w-20 h-20 shrink-0 mb-3">
                <Image 
                  src={item.image_url || 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&q=80&w=200'} 
                  alt={item.name_en} 
                  fill 
                  sizes="80px" 
                  className="rounded-full object-cover shadow-sm border" 
                  style={{ borderColor: 'var(--customer-border)' }}
                />
              </div>
              <p className="text-center font-jakarta text-xs font-medium leading-tight line-clamp-2 mb-1.5" style={{ color: 'var(--customer-text)' }}>
                {item.name_en}
              </p>
              <span className="text-[11px] font-bold" style={{ color: 'var(--customer-primary)' }}>
                ₨ {Number(item.effective_price || item.price)}
              </span>
            </motion.div>
          ))}
        </div>

        <div className="mt-2 pb-safe flex flex-col gap-3">
          <button 
            onClick={() => {
              if (tableId) {
                const params = qrToken ? `?qr=${encodeURIComponent(qrToken)}` : '';
                router.push(`/customer/tables/${tableId}/menu${params}`);
                return;
              }
              router.push('/customer/menu');
            }}
            className="w-full h-[56px] rounded-xl font-fraunces text-[17px] shadow-elevated transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
            style={{ backgroundColor: 'var(--customer-accent)', color: 'var(--customer-on-accent)' }}
          >
            {theme.checkout_label || 'Browse Full Menu'} <span>→</span>
          </button>
          {theme.show_store_contact && (data?.cafe?.address || data?.cafe?.phone) && (
            <p className="text-center text-[11px] mt-3" style={{ color: 'var(--customer-muted)' }}>
              {data.cafe.address} {data.cafe.address && data.cafe.phone && '·'} {data.cafe.phone}
            </p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
