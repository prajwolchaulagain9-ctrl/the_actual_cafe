import Image from 'next/image';
import Link from 'next/link';
import { Coffee, LogIn, QrCode, ShieldCheck, Store } from 'lucide-react';
import { DASHBOARD_ROUTES } from '@/lib/routes';

export default function Home() {
  return (
    <main className="min-h-screen bg-paper">
      <section className="relative min-h-[86vh] px-4 py-5 flex items-center overflow-hidden">
        <Image
          src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=1800"
          alt="Fresh coffee on a cafe counter"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-overlay via-overlay/70 to-overlay/25" />
        <div className="relative z-10 max-w-6xl mx-auto w-full text-white">
          <div className="mb-10 flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-saffron flex items-center justify-center font-bold">CP</div>
            <div>
              <p className="font-jakarta font-bold">SwadSync</p>
              <p className="text-xs text-white/75">Multi-cafe ordering and operations</p>
            </div>
          </div>
          <div className="max-w-2xl">
            <h1 className="font-fraunces text-4xl md:text-6xl font-semibold leading-tight">Order, earn rewards, and manage every cafe from one place.</h1>
            <p className="mt-4 text-white/85 text-base md:text-lg max-w-xl">Customers can choose a cafe or continue from a table QR. Owners and staff can run menus, tables, QR links, loyalty, and reviews.</p>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
              <Link href={DASHBOARD_ROUTES.customer} className="min-h-14 rounded-lg bg-saffron text-white px-5 flex items-center justify-center gap-2 font-semibold shadow-elevated">
                <Coffee size={19} /> Customer ordering
              </Link>
              <Link href="/auth/login" className="min-h-14 rounded-lg bg-white/15 border border-white/25 backdrop-blur-md px-5 flex items-center justify-center gap-2 font-semibold">
                <LogIn size={19} /> Admin and staff login
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section className="max-w-6xl mx-auto px-4 py-7 grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          { icon: Store, title: 'Cafe selection', text: 'Browse active cafes and open scoped menus.' },
          { icon: QrCode, title: 'Table QR flow', text: 'QR links resolve to the right cafe and table.' },
          { icon: ShieldCheck, title: 'Loyalty aware', text: 'Login earns points; QR guests see the no-points warning.' },
        ].map((item) => (
          <div key={item.title} className="bg-white border border-border rounded-lg p-5">
            <item.icon size={22} className="text-forest" />
            <h2 className="mt-3 font-jakarta font-bold text-ink">{item.title}</h2>
            <p className="mt-1 text-sm text-ink-soft">{item.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
