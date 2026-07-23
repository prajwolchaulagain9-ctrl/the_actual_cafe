import Navbar        from '@/components/landing/Navbar';
import Hero          from '@/components/landing/Hero';
import TrustBar      from '@/components/landing/TrustBar';
import Features      from '@/components/landing/Features';
import HowItWorks    from '@/components/landing/HowItWorks';
import BuiltForNepal from '@/components/landing/BuiltForNepal';
import Pricing       from '@/components/landing/Pricing';
import Footer        from '@/components/landing/Footer';


export const metadata = {
  title: 'Swad Link — The complete café management system for Nepal',
  description:
    'Swad Link connects QR ordering, customer accounts, cafe operations, staff workflows, subscriptions, customer themes, and reporting in one web system.',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Swad Link',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description: 'Multi-page cafe operations system for Nepal: QR ordering, owner operations, staff workflows, customer accounts, subscriptions, themes, and reporting.',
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
      <TrustBar />
      <Features />
      <HowItWorks />
      <BuiltForNepal />
      <Pricing />
      <Footer />
    </main>
  );
}
