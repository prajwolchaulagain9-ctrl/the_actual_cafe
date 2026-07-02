import type { Metadata } from 'next';
import { Fraunces, DM_Sans, Sora, Plus_Jakarta_Sans, Noto_Sans_Devanagari } from 'next/font/google';
import SessionManager from '@/components/shared/SessionManager';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const sora = Sora({
  subsets: ['latin'],
  variable: '--font-sora',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const devanagari = Noto_Sans_Devanagari({
  weight: ['400', '500', '600', '700'],
  subsets: ['devanagari'],
  variable: '--font-devanagari',
  display: 'swap',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://swadsync.com';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'SwadSync — Cafe Management for Nepal',
    template: '%s | SwadSync',
  },
  description: 'SwadSync gives your café QR ordering, loyalty rewards, kitchen display, POS, inventory and analytics — in one platform, ready in minutes.',
  keywords: ['cafe management', 'QR ordering', 'Nepal cafe', 'restaurant POS', 'loyalty rewards', 'kitchen display'],
  openGraph: {
    type: 'website',
    siteName: 'SwadSync',
    title: 'SwadSync — Cafe Management for Nepal',
    description: 'QR ordering, loyalty, kitchen display, POS, and analytics — built for Nepal cafes.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'SwadSync cafe management' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SwadSync — Cafe Management for Nepal',
    description: 'QR ordering, loyalty, kitchen display, POS, and analytics — built for Nepal cafes.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${fraunces.variable} ${dmSans.variable} ${sora.variable} ${jakarta.variable} ${devanagari.variable} font-satoshi antialiased`}>
        <SessionManager />
        {children}
      </body>
    </html>
  );
}
