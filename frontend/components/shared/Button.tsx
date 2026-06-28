'use client';

import { ButtonHTMLAttributes, forwardRef, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant =
  | 'saffron'
  | 'forest'
  | 'crimson'
  | 'outline'
  | 'ghost'
  | 'neutral';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Show a spinner and disable the button. */
  loading?: boolean;
  /** Stretch to the full width of the parent. */
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  saffron: 'bg-saffron text-white hover:bg-saffron-dark',
  forest: 'bg-forest text-white hover:bg-forest-dark',
  crimson: 'bg-crimson text-white hover:opacity-90',
  outline: 'border border-border text-ink hover:bg-paper-dark',
  ghost: 'text-ink-soft hover:bg-paper-dark hover:text-ink',
  neutral: 'bg-paper-dark text-ink hover:bg-border',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-2 text-sm rounded-lg gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-5 py-3 text-base rounded-xl gap-2',
};

/**
 * Canonical button for the app. Standardizes radius, weight, hover, and
 * disabled states so every CTA looks the same. Use `variant` for color
 * (saffron is the default primary; forest for the admin theme; crimson for
 * destructive actions) and `size` for scale. Extra `className` is merged last.
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'saffron',
    size = 'md',
    loading = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    disabled,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
});

export default Button;
