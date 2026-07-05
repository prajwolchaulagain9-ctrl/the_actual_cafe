'use client';

import Image from 'next/image';
import Link from 'next/link';

interface BrandLogoProps {
  href?: string;
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  compact?: boolean;
  dark?: boolean;
}

const sizeMap = {
  sm: { box: 'h-8 w-8', image: 28, text: 'text-sm' },
  md: { box: 'h-10 w-10', image: 36, text: 'text-base' },
  lg: { box: 'h-14 w-14', image: 52, text: 'text-lg' },
} as const;

export default function BrandLogo({ href, showText = true, size = 'md', className = '', compact = false, dark = false }: BrandLogoProps) {
  const Wrapper = href ? Link : 'div';
  const content = (
    <>
      <div className={`relative overflow-hidden rounded-xl border ${dark ? 'border-white/10 bg-white/95' : 'border-border bg-white'} ${sizeMap[size].box} ${compact ? 'shrink-0' : ''}`}>
        <Image src="/swadlink-logo.png" alt="Swad Link logo" fill sizes={`${sizeMap[size].image}px`} className="object-cover" priority={false} />
      </div>
      {showText && (
        <div className={`flex flex-col leading-tight ${compact ? 'hidden sm:flex' : ''}`}>
          <span className={`font-fraunces font-bold ${dark ? 'text-white' : 'text-ink'} ${sizeMap[size].text}`}>Swad Link</span>
          <span className={`text-[10px] font-bold uppercase tracking-widest leading-none mt-0.5 ${dark ? 'text-saffron/80' : 'text-saffron'}`}>
            Cafe Management
          </span>
        </div>
      )}
    </>
  );

  return (
    <Wrapper href={href || '#'} className={`inline-flex items-center gap-3 ${className}`}>
      {content}
    </Wrapper>
  );
}
