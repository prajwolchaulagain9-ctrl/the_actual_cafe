'use client';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  autoDismiss?: boolean;
}

export default function Toast({ message, type, onClose, autoDismiss = true }: ToastProps) {
  const [mounted, setMounted] = useState(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (autoDismiss) {
      const timer = setTimeout(() => {
        onCloseRef.current();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [autoDismiss]);

  const typeConfig = {
    success: { icon: CheckCircle2, bg: 'bg-forest', text: 'text-white' },
    error: { icon: AlertCircle, bg: 'bg-crimson', text: 'text-white' },
    warning: { icon: AlertTriangle, bg: 'bg-turmeric', text: 'text-ink' },
    info: { icon: Info, bg: 'bg-saffron', text: 'text-white' },
  };

  const { icon: Icon, bg, text } = typeConfig[type];

  if (!mounted) return null;

  return createPortal(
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
      className={`fixed bottom-[calc(64px+env(safe-area-inset-bottom)+24px)] left-4 right-4 z-[70] flex min-w-0 items-center justify-between gap-3 rounded-xl p-4 shadow-elevated md:bottom-6 md:left-auto md:right-6 md:w-[min(28rem,calc(100vw-3rem))] ${bg} ${text}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Icon size={20} className="shrink-0" />
        <p className="min-w-0 break-words text-sm font-medium">{message}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="-m-2 flex size-11 shrink-0 items-center justify-center rounded-lg opacity-80 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
      >
        <X size={18} />
      </button>
    </motion.div>,
    document.body,
  );
}
