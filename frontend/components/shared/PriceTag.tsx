import { useMemo } from 'react';

interface PriceTagProps {
  amount: number;
  size?: 'sm' | 'md' | 'lg';
  currency?: string;
  className?: string;
}

export default function PriceTag({ amount, size = 'md', currency = '₨', className = '' }: PriceTagProps) {
  const formattedAmount = useMemo(() => {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount);
  }, [amount]);

  const sizeStyles = {
    sm: 'text-sm',
    md: 'text-base font-semibold',
    lg: 'text-2xl font-fraunces font-semibold text-saffron'
  };

  return (
    <span className={`${sizeStyles[size]} ${className}`}>
      {currency} {formattedAmount}
    </span>
  );
}
