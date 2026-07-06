import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Request a Cafe Account — Choose Plan or Free Trial',
  description: 'Choose Starter, Growth, Business, or a free trial before requesting your Swad Link cafe account. Approved within 24 hours.',
  openGraph: {
    title: 'Request a Cafe Account — Swad Link',
    description: 'Choose a paid plan or a free trial before submitting your cafe request. Approved within 24 hours.',
    type: 'website',
  },
};

export default function RequestCafeLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
