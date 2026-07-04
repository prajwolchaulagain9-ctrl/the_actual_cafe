'use client';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag } from 'lucide-react';
import PriceTag from './PriceTag';
import type React from 'react';

interface CartButtonProps {
  itemCount: number;
  totalPrice: number;
  onClick: () => void;
  style?: React.CSSProperties;
}

export default function CartButton({ itemCount, totalPrice, onClick, style }: CartButtonProps) {
  return (
    <AnimatePresence>
      {itemCount > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className="fixed bottom-[calc(64px+env(safe-area-inset-bottom)+16px)] left-4 right-4 z-40"
        >
          <button 
            onClick={onClick}
            className="w-full bg-saffron text-white rounded-xl shadow-elevated p-4 flex items-center justify-between active:opacity-90 transition-colors"
            style={style}
          >
            <div className="flex items-center gap-3">
              <ShoppingBag size={20} />
              <motion.span 
                key={itemCount}
                initial={{ scale: 1.2 }}
                animate={{ scale: 1 }}
                className="font-semibold text-sm"
              >
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </motion.span>
            </div>
            <PriceTag amount={totalPrice} className="text-white" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
