import Navbar      from '@/components/landing/Navbar';
import Hero        from '@/components/landing/Hero';
import Features    from '@/components/landing/Features';
import HowItWorks  from '@/components/landing/HowItWorks';
import MotionShowcase from '@/components/landing/MotionShowcase';
import SystemMap   from '@/components/landing/SystemMap';
import Pricing     from '@/components/landing/Pricing';
import CTA         from '@/components/landing/CTA';
import Footer      from '@/components/landing/Footer';

export const metadata = {
  title: 'Swad Link — The complete café management system for Nepal',
  description:
    'Swad Link connects QR ordering, customer accounts, owner/admin operations, staff workflows, subscriptions, customer themes, and platform administration in one web system.',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Swad Link',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description: 'Multi-page cafe operations system for Nepal: QR ordering, owner/admin portals, staff workflows, customer accounts, subscriptions, themes, and platform administration.',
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
      <SystemMap />
      <HowItWorks />
      <MotionShowcase />
      <Pricing />
      <CTA />
      <Footer />
    </main>
  );
}
