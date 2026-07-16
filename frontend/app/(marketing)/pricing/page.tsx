import Navbar from '@/components/landing/Navbar';
import Pricing from '@/components/landing/Pricing';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'Pricing | Swad Link',
  description: 'Simple, transparent pricing. Start with a 14-day free trial, then upgrade to Pro starting at Rs. 999/month.',
};

export default function PricingPage() {
  return (
    <main className="landing-page font-satoshi bg-[#FFFBF3] pt-16">
      <Navbar />
      <Pricing />
      <Footer />
    </main>
  );
}
