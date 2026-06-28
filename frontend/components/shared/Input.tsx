'use client';

import { InputHTMLAttributes, forwardRef, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  /** Optional helper/hint shown under the field. */
  hint?: string;
  leftIcon?: ReactNode;
}

export const inputBaseClass =
  'h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/60 focus:border-saffron focus:ring-1 focus:ring-saffron disabled:opacity-60';

/**
 * Canonical text input. Standardizes height, radius, border, and saffron focus
 * ring across every form. Pass `label`/`error`/`hint` for the common field
 * wrapper, or use it bare for custom layouts.
 */
const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, leftIcon, className, id, ...rest },
  ref,
) {
  const control = (
    <div className={cn(leftIcon && 'relative')}>
      {leftIcon && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft">
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        id={id}
        className={cn(
          inputBaseClass,
          leftIcon && 'pl-10',
          error && 'border-crimson focus:border-crimson focus:ring-crimson',
          className,
        )}
        {...rest}
      />
    </div>
  );

  if (!label && !error && !hint) return control;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-semibold text-ink-soft">
          {label}
        </label>
      )}
      {control}
      {error ? (
        <p className="text-xs text-crimson">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-soft">{hint}</p>
      ) : null}
    </div>
  );
});

export default Input;
