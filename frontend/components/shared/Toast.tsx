'use client';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  autoDismiss?: boolean;
}

export default function Toast({ message, type, onClose, autoDismiss = true }: ToastProps) {
  useEffect(() => {
    if (autoDismiss) {
      const timer = setTimeout(() => {
        onClose();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [autoDismiss, onClose]);

  const typeConfig = {
    success: { icon: CheckCircle2, bg: 'bg-forest', text: 'text-white' },
    error: { icon: AlertCircle, bg: 'bg-crimson', text: 'text-white' },
    warning: { icon: AlertTriangle, bg: 'bg-turmeric', text: 'text-ink' },
    info: { icon: Info, bg: 'bg-saffron', text: 'text-white' },
  };

  const { icon: Icon, bg, text } = typeConfig[type];

  return (
    <motion.div
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={(e, { offset, velocity }) => {
        if (Math.abs(offset.x) > 50 || Math.abs(velocity.x) > 500) {
          onClose();
        }
      }}
      role="status"
      aria-live="polite"
      className={`fixed bottom-[calc(64px+env(safe-area-inset-bottom)+24px)] left-4 right-4 flex items-center justify-between p-4 rounded-xl shadow-elevated z-50 ${bg} ${text}`}
    >
      <div className="flex items-center gap-3">
        <Icon size={20} />
        <p className="font-medium text-sm">{message}</p>
      </div>
      <button onClick={onClose} className="opacity-80 hover:opacity-100">
        <X size={18} />
      </button>
    </motion.div>
  );
}
