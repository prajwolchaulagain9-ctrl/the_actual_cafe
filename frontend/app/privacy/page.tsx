import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';

export const metadata = {
  title: 'Privacy Policy | Swad Link',
  description: 'Privacy policy for Swad Link covering cafe account data, customer ordering data, QR sessions, analytics, and support contact information.',
};

export default function PrivacyPage() {
  return (
    <main className="landing-page font-satoshi bg-[#FFFBF3] pt-16">
      <Navbar />
      <section className="mx-auto max-w-4xl px-5 md:px-10 py-16 text-[#1C1208]">
        <h1 className="text-4xl md:text-5xl font-fraunces font-bold">Privacy Policy</h1>
        <p className="mt-4 text-[#6B4220] leading-relaxed">Swad Link collects only the data needed to run cafe accounts, customer orders, QR sessions, and support. We do not publish customer personal data publicly.</p>
        <div className="mt-8 space-y-6 text-sm leading-7 text-[#44260F]">
          <div>
            <h2 className="text-lg font-bold text-[#1C1208]">Information we collect</h2>
            <p className="mt-2">Cafe signup information, staff account details, customer contact details submitted for ordering or support, table QR scans, order history, payment status, and usage analytics used to operate the service.</p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1C1208]">How we use information</h2>
            <p className="mt-2">To provide ordering, track orders, manage staff and menus, process support requests, improve reliability, and keep the cafe account secure. We may send service emails related to account activity.</p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1C1208]">Sharing</h2>
            <p className="mt-2">We share cafe data with the cafe account holders and staff who need access to operate the account. We do not sell customer information.</p>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#1C1208]">Contact</h2>
            <p className="mt-2">Questions about privacy can be sent to <a className="underline" href="mailto:hello@swadlink.com">hello@swadlink.com</a>.</p>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
