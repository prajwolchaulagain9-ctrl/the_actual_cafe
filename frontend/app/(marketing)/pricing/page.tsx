import Navbar from '@/components/landing/Navbar';
import Pricing from '@/components/landing/Pricing';
import CTA from '@/components/landing/CTA';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'Request a quote | Swad Link',
  description: 'Swad Link pricing is quote-based. Start with a free 14-day trial, then contact us for pricing matched to your table count, branch count, and support needs.',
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