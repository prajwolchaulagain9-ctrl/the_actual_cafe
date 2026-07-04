import Navbar from '@/components/landing/Navbar';
import Pricing from '@/components/landing/Pricing';
import CTA from '@/components/landing/CTA';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'Pricing | Swad Link',
  description: 'Compare Swad Link Starter, Growth, Business, and Trial access across QR ordering, staff operations, inventory, loyalty, coupons, reports, and customer themes.',
};

export default function PricingPage() {
  return (
    <main className="landing-page font-satoshi bg-[#FFFBF3] pt-16">
      <Navbar />
      <Pricing />
      <CTA />
      <Footer />
    </main>
  );
}