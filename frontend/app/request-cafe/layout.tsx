import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Request a Cafe Account — Free 14-Day Trial',
  description: 'Request a Swad Link account for your cafe. Approved within 24 hours. 14-day free trial with full Growth features — QR ordering, POS, kitchen display, loyalty, and more.',
  openGraph: {
    title: 'Request a Cafe Account — Swad Link',
    description: '14-day free trial. QR ordering, POS, kitchen display, loyalty & more. Approved within 24 hours.',
    type: 'website',
  },
};

export default function RequestCafeLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
