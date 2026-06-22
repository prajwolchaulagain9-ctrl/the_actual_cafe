'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';

export default function AuthLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Only customer auth routes should be here. Staff routes are outside /auth.
    // If they are authenticating via /auth/*, they MUST have a valid QR session.
    // Allow oauth callback to process without immediate kicking, but typically they should have a session anyway.
    // Let's enforce it on all /auth pages.
    import('@/lib/qrSession').then(({ getScanSession }) => {
      if (!getScanSession() && !pathname.includes('/oauth/callback')) {
        router.replace('/qr-gate');
      }
    });
  }, [router, pathname]);

  return (
    <div className="min-h-screen w-full bg-paper relative flex flex-col items-center justify-center p-4">
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-[0.04]"
        style={{
          backgroundImage: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 320"><path fill="%231C1208" fill-opacity="1" d="M0,224L60,213.3C120,203,240,181,360,181.3C480,181,600,203,720,224C840,245,960,267,1080,261.3C1200,256,1320,224,1380,208L1440,192L1440,320L1380,320C1320,320,1200,320,1080,320C960,320,840,320,720,320C600,320,480,320,360,320C240,320,120,320,60,320L0,320Z"></path><path fill="%231C1208" fill-opacity="1" d="M0,160L48,176C96,192,192,224,288,208C384,192,480,128,576,133.3C672,139,768,213,864,240C960,267,1056,245,1152,213.3C1248,181,1344,139,1392,117.3L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"></path></svg>')`,
          backgroundPosition: 'bottom',
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <div className="z-10 w-full max-w-[390px] flex flex-col items-center">
        {children}
      </div>
    </div>
  );
}
