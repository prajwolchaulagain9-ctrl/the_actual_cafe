import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Browse Menu',
  description: 'Browse the full menu and place your order directly from your table. No app needed.',
  openGraph: {
    title: 'Browse Menu — Swad Link',
    description: 'Browse the full menu and place your order directly from your table.',
    type: 'website',
  },
};

export default function MenuBrowseLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
