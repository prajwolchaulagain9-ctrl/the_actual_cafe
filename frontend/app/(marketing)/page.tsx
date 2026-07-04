import Navbar      from '@/components/landing/Navbar';
import Hero        from '@/components/landing/Hero';
import Features    from '@/components/landing/Features';
import HowItWorks  from '@/components/landing/HowItWorks';
import Dashboard   from '@/components/landing/Dashboard';
import Pricing     from '@/components/landing/Pricing';
import CTA         from '@/components/landing/CTA';
import Footer      from '@/components/landing/Footer';

export const metadata = {
  title: 'Swad Link — The complete café management system for Nepal',
  description:
    'Swad Link gives your café QR ordering, loyalty rewards, kitchen display, POS, inventory and analytics — in one platform, ready in minutes.',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Swad Link',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description: 'Complete cafe management system for Nepal — QR ordering, loyalty, POS, kitchen display, and analytics.',
  offers: {
    '@type': 'Offer',
    priceCurrency: 'NPR',
    price: '999',
    description: 'Starting from Rs. 999/month',
  },
  url: 'https://swadlink.com',
};

export default function SwadLinkLanding() {
  return (
    <main className="landing-page font-satoshi">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Navbar />
      <Hero />
      <Features />
      <HowItWorks />
      <Pricing />
      <Dashboard />
      <CTA />
      <Footer />
    </main>
  );
}
