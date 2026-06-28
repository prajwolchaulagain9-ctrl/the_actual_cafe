'use client';

import { TextareaHTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

/**
 * Canonical textarea. Shares Input's border/radius/focus styling.
 */
const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, className, id, rows = 3, ...rest },
  ref,
) {
  const control = (
    <textarea
      ref={ref}
      id={id}
      rows={rows}
      className={cn(
        'w-full rounded-xl border border-border bg-paper px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/60 focus:border-saffron focus:ring-1 focus:ring-saffron disabled:opacity-60',
        error && 'border-crimson focus:border-crimson focus:ring-crimson',
        className,
      )}
      {...rest}
    />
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

export default Textarea;
