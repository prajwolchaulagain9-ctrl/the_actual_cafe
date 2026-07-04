import Navbar from '@/components/landing/Navbar';
import HowItWorks from '@/components/landing/HowItWorks';
import Dashboard from '@/components/landing/Dashboard';
import CTA from '@/components/landing/CTA';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'How It Works | Swad Link',
  description: 'See how Swad Link moves from cafe request and platform approval to owner setup, QR ordering, staff fulfillment, and reporting.',
};

export default function HowItWorksPage() {
  return (
    <main className="landing-page font-satoshi bg-[#FFFBF3] pt-16">
      <Navbar />
      <HowItWorks />
      <Dashboard />
      <CTA />
      <Footer />
    </main>
  );
}