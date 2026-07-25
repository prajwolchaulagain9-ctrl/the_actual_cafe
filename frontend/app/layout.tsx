import type { Metadata, Viewport } from 'next';
import { Fraunces, Plus_Jakarta_Sans, Noto_Sans_Devanagari, Sora, Nunito, DM_Sans, Playfair_Display } from 'next/font/google';
import SessionManager from '@/components/shared/SessionManager';
import OfflineBanner from '@/components/shared/OfflineBanner';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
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

const sora = Sora({
  subsets: ['latin'],
  variable: '--font-sora',
  display: 'swap',
});

const nunito = Nunito({
  subsets: ['latin'],
  variable: '--font-nunito',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  display: 'swap',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://swadlink.com';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Swad Link — Cafe Management for Nepal',
    template: '%s | Swad Link',
  },
  description: 'Swad Link gives your cafe QR ordering, staff workflows, customer accounts, reports, and plan-based operations — in one platform, ready in minutes.',
  keywords: ['cafe management', 'QR ordering', 'Nepal cafe', 'staff management', 'customer accounts', 'reports'],
  openGraph: {
    type: 'website',
    siteName: 'Swad Link',
    title: 'Swad Link — Cafe Management for Nepal',
    description: 'QR ordering, staff workflows, customer accounts, and analytics — built for Nepal cafes.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Swad Link cafe management' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Swad Link — Cafe Management for Nepal',
    description: 'QR ordering, staff workflows, customer accounts, and analytics — built for Nepal cafes.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${fraunces.variable} ${jakarta.variable} ${devanagari.variable} ${sora.variable} ${nunito.variable} ${dmSans.variable} ${playfair.variable} font-jakarta antialiased`}>
        <SessionManager />
        <OfflineBanner />
        {children}
      </body>
    </html>
  );
}
