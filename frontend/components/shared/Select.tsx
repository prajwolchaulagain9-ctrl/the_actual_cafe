'use client';

import { SelectHTMLAttributes, forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

/**
 * Canonical select. Matches Input's height/radius/focus styling so dropdowns
 * line up with text fields in the same form.
 */
const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, className, id, children, ...rest },
  ref,
) {
  const control = (
    <div className="relative">
      <select
        ref={ref}
        id={id}
        className={cn(
          'h-11 w-full appearance-none rounded-xl border border-border bg-paper px-3 pr-9 text-sm text-ink outline-none transition-colors focus:border-saffron focus:ring-1 focus:ring-saffron disabled:opacity-60',
          error && 'border-crimson focus:border-crimson focus:ring-crimson',
          className,
        )}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft"
      />
    </div>
  );

  if (!label && !error) return control;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-semibold text-ink-soft">
          {label}
        </label>
      )}
      {control}
      {error && <p className="text-xs text-crimson">{error}</p>}
    </div>
  );
});

export default Select;
