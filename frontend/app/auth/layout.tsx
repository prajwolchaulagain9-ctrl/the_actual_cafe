'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';

export default function AuthLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Customer auth routes require a valid QR scan session. A few /auth pages are
    // not customer table-side flows and must stay reachable without one:
    //  - /auth/oauth/callback: needs to finish processing the provider redirect.
    //  - /auth/set-password: forced password change for staff/admins.
    //  - /auth/setup: staff redeeming an emailed/shared password setup link.
    //  - /auth/forgot-password: password recovery, no table involved.
    const QR_EXEMPT_PATHS = [
      '/auth/oauth/callback',
      '/auth/set-password',
      '/auth/setup',
      '/auth/forgot-password',
    ];
    if (QR_EXEMPT_PATHS.some((p) => pathname.startsWith(p))) return;

    import('@/lib/qrSession').then(({ getScanSession }) => {
      if (!getScanSession()) {
        router.replace('/qr-gate');
      }
    });
  }, [router, pathname]);

  return (
    <div className="min-h-screen w-full flex bg-paper">
      <div className="hidden lg:flex lg:w-1/2 relative bg-ink items-center justify-center overflow-hidden">
        <div className="absolute inset-0">
          <Image 
            src="/cafe_auth_bg.png" 
            alt="Cafe Interior" 
            fill
            priority
            className="object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-ink/10" />
        </div>
        <div className="relative z-10 p-12 text-white max-w-xl flex flex-col items-center text-center mt-auto mb-20">
          <div className="w-16 h-1 bg-saffron mb-8 rounded-full" />
          <h2 className="font-fraunces text-4xl lg:text-5xl font-bold mb-6 leading-tight">Crafting Perfect Moments</h2>
          <p className="text-white/80 text-lg font-medium leading-relaxed">
            The ultimate platform to seamlessly manage your cafe, delight your customers, and grow your business.
          </p>
        </div>
      </div>
      
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-4 sm:p-8 xl:p-12 relative overflow-hidden">
        {/* Subtle decorative background element for the form side */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-saffron/5 rounded-full blur-[100px] pointer-events-none -translate-y-1/2 translate-x-1/3" />
        
        <div className="w-full max-w-[420px] relative z-10 flex flex-col items-center">
          {children}
        </div>
      </div>
    </div>
  );
}
