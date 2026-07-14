'use client';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Plus, Minus, Heart } from 'lucide-react';
import PriceTag from './PriceTag';
import { useFavoriteStore } from '@/store/favoriteStore';

export interface Item {
  id: string;
  name: string;
  price: number;
  image: string;
  description: string;
  category: string;
  /** Preparation time in minutes from the backend menu item. */
  preparationTimeMins?: number;
  isFeatured?: boolean;
}

interface ItemCardProps {
  variant: 'customer' | 'staff' | 'customer-list';
  item: Item;
  cartQty?: number;
  onAdd?: () => void;
  onIncrement?: () => void;
  onDecrement?: () => void;
}

export default function ItemCard({ variant, item, cartQty = 0, onAdd, onIncrement, onDecrement }: ItemCardProps) {
  const isFav = useFavoriteStore(state => state.isFavorite(item.id));
  const toggleFav = useFavoriteStore(state => state.toggleFavorite);

  if (variant === 'staff') {
    return (
      <motion.div 
        whileTap={{ scale: 0.97 }}
        onClick={cartQty === 0 ? onAdd : onIncrement}
        className="flex items-center gap-3 p-2 bg-paper rounded-xl shadow-card active:shadow-none cursor-pointer"
      >
        <div className="relative w-16 h-16 shrink-0">
          <Image src={item.image} alt={item.name} fill sizes="64px" className="object-cover rounded-lg" />
          {cartQty > 0 && (
            <div className="absolute -top-2 -right-2 bg-saffron text-white text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full">
              {cartQty}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-jakarta text-sm font-bold text-ink truncate">{item.name}</h4>
          <PriceTag amount={item.price} size="sm" className="text-saffron" />
        </div>
      </motion.div>
    );
  }

  if (variant === 'customer-list' || variant === 'customer') {
    return (
      <div className="bg-paper rounded-2xl shadow-card overflow-hidden flex w-full h-[140px] relative">
        <button 
          onClick={(e) => { e.stopPropagation(); toggleFav(item.id); }}
          aria-label={isFav ? `Remove ${item.name} from favorites` : `Add ${item.name} to favorites`}
          className="absolute top-2 left-2 z-10 w-11 h-11 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center text-turmeric shadow-sm"
        >
          <Heart size={16} className={isFav ? "fill-turmeric" : ""} />
        </button>
        <div className="relative w-[120px] h-full shrink-0">
          <Image src={item.image} alt={item.name} fill sizes="120px" className="object-cover" />
        </div>
        <div className="p-3 flex flex-col flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <h3 className="font-fraunces text-base font-semibold text-ink line-clamp-1 leading-snug">{item.name}</h3>
            {item.isFeatured && (
              <span className="shrink-0 inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-widest bg-saffron text-white shadow-sm mt-0.5">
                Featured
              </span>
            )}
          </div>
          <p className="font-jakarta text-xs text-ink-soft line-clamp-2 mt-1 mb-2">{item.description}</p>
          
          <div className="mt-auto flex items-center justify-between">
            <PriceTag amount={item.price} size="md" />
            
            {cartQty === 0 ? (
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  onAdd?.();
                }}
                aria-label={`Add ${item.name}`}
                className="w-11 h-11 rounded-full bg-saffron text-white flex items-center justify-center active:bg-saffron-dark transition-colors shadow-sm"
              >
                <Plus size={16} />
              </button>
            ) : (
              <div className="flex items-center bg-saffron-light rounded-full p-1 gap-2.5">
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    onDecrement?.();
                  }}
                  aria-label={`Remove one ${item.name}`}
                  className="w-8 h-8 bg-paper text-saffron rounded-full flex items-center justify-center shadow-sm"
                >
                  <Minus size={14} />
                </button>
                <span className="font-fraunces font-bold text-sm text-saffron-dark min-w-[12px] text-center">
                  <motion.span
                    key={cartQty}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="inline-block"
                  >
                    {cartQty}
                  </motion.span>
                </span>
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    onIncrement?.();
                  }}
                  aria-label={`Add one ${item.name}`}
                  className="w-8 h-8 bg-paper text-saffron rounded-full flex items-center justify-center shadow-sm"
                >
                  <Plus size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
