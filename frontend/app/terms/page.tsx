import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'Terms & Conditions | Swad Link',
  description: 'Terms and conditions for using Swad Link cafe software, customer ordering, and account access.',
};

export default function TermsPage() {
  return (
    <main className="landing-page font-satoshi bg-[#FFFBF3] pt-16">
      <Navbar />
      <section className="mx-auto max-w-4xl px-5 md:px-10 py-16 text-[#1C1208]">
        <h1 className="text-4xl md:text-5xl font-fraunces font-bold">Terms & Conditions</h1>
        <p className="mt-4 text-[#6B4220] leading-relaxed">These terms govern access to Swad Link for cafe owners, staff, and customers. By using the platform you agree to use it lawfully and keep account credentials secure.</p>
        <div className="mt-8 space-y-6 text-sm leading-7 text-[#44260F]">
          <div>
            <h2 className="text-lg font-bold text-[#1C1208]">Service use</h2>
            <p className="mt-2">You may only use the service for lawful cafe operations and customer ordering. Account holders are responsible for the accuracy of the cafe information they publish.</p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1C1208]">Accounts and access</h2>
            <p className="mt-2">You are responsible for protecting login credentials, staff permissions, and QR access tokens. Notify us promptly if you suspect unauthorized access.</p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1C1208]">Data and availability</h2>
            <p className="mt-2">We work to keep the service available and data safe, but no system is perfectly secure. Use backups and prudent operational controls where appropriate.</p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1C1208]">Contact</h2>
            <p className="mt-2">Questions about these terms can be sent to <a className="underline" href="mailto:hello@swadlink.com">hello@swadlink.com</a>.</p>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
