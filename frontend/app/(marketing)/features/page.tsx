import Navbar from '@/components/landing/Navbar';
import Features from '@/components/landing/Features';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'Features | Swad Link',
  description: 'Explore Swad Link features: QR ordering, kitchen display, staff management, analytics, customer accounts, and multi-branch support.',
};

export default function FeaturesPage() {
  return (
    <main className="landing-page font-satoshi bg-[#FFFBF3] pt-16">
      <Navbar />
      <Features />
      <Footer />
    </main>
  );
}
