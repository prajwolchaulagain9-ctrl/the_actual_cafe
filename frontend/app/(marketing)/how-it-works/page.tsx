import Navbar from '@/components/landing/Navbar';
import HowItWorks from '@/components/landing/HowItWorks';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'How It Works | Swad Link',
  description: 'Get your cafe on Swad Link in 3 simple steps: request access, add your menu, and go live with QR ordering.',
};

export default function HowItWorksPage() {
  return (
    <main className="landing-page font-satoshi bg-[#FFFBF3] pt-16">
      <Navbar />
      <HowItWorks />
      <Footer />
    </main>
  );
}
