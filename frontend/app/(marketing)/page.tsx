import Navbar      from '@/components/landing/Navbar';
import Hero        from '@/components/landing/Hero';
import Features    from '@/components/landing/Features';
import HowItWorks  from '@/components/landing/HowItWorks';
import Dashboard   from '@/components/landing/Dashboard';
import CTA         from '@/components/landing/CTA';
import Footer      from '@/components/landing/Footer';

export const metadata = {
  title: 'SwadSync — The complete café management system for Nepal',
  description:
    'SwadSync gives your café QR ordering, loyalty rewards, kitchen display, POS, inventory and analytics — in one platform, ready in minutes.',
};

export default function SwadSyncLanding() {
  return (
    <main className="landing-page font-satoshi">
      <Navbar />
      <Hero />
      <Features />
      <HowItWorks />
      <Dashboard />
      <CTA />
      <Footer />
    </main>
  );
}
