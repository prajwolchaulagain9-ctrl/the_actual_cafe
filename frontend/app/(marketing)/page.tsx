import Navbar        from '@/components/landing/Navbar';
import Hero          from '@/components/landing/Hero';
import Features      from '@/components/landing/Features';
import HowItWorks    from '@/components/landing/HowItWorks';
import BuiltForNepal from '@/components/landing/BuiltForNepal';
import CTA           from '@/components/landing/CTA';
import Footer        from '@/components/landing/Footer';

export const metadata = {
  title: 'Swad Link — The complete café management system for Nepal',
  description:
    'Swad Link connects QR ordering, customer accounts, café operations, staff workflows, and real-time reporting in one web-based platform built for Nepal.',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Swad Link',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description:
    'Café management system for Nepal: QR ordering, kitchen display, staff management, customer accounts, and analytics.',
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
      <BuiltForNepal />
      <CTA />
      <Footer />
    </main>
  );
}
