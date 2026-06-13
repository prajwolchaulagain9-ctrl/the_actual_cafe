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

export const metadata: Metadata = {
  title: 'SwadSync',
  description: 'A multi-cafe ordering and operations system',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${fraunces.variable} ${dmSans.variable} ${sora.variable} ${jakarta.variable} ${devanagari.variable} font-dm-sans antialiased`}>
        <SessionManager />
        {children}
      </body>
    </html>
  );
}
