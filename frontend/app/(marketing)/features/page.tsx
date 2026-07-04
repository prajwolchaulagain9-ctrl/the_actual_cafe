import Navbar from '@/components/landing/Navbar';
import Features from '@/components/landing/Features';
import SystemMap from '@/components/landing/SystemMap';
import CTA from '@/components/landing/CTA';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'Features | Swad Link',
  description: 'Explore Swad Link modules for QR ordering, owner/admin operations, staff workflows, customer accounts, platform controls, and Business customer themes.',
};

export default function FeaturesPage() {
  return (
    <main className="landing-page font-satoshi bg-[#FFFBF3] pt-16">
      <Navbar />
      <Features />
      <SystemMap />
      <CTA />
      <Footer />
    </main>
  );
}