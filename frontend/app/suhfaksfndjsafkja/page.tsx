import { Suspense } from 'react';
import Image from 'next/image';
import LoginForm from '@/app/auth/login/login-form';

export default function SuperAdminLogin() {
  return (
    <div className="min-h-screen w-full flex bg-paper">
      <div className="hidden lg:flex lg:w-1/2 relative bg-ink items-center justify-center overflow-hidden">
        <div className="absolute inset-0">
          <Image 
            src="/cafe_auth_bg.png" 
            alt="Platform Management" 
            fill
            priority
            className="object-cover grayscale opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/20" />
        </div>
        <div className="relative z-10 p-12 text-white max-w-xl flex flex-col items-center text-center mt-auto mb-20">
          <div className="w-16 h-1 bg-crimson mb-8 rounded-full" />
          <h2 className="font-fraunces text-4xl lg:text-5xl font-bold mb-6 leading-tight">Global Command Center</h2>
          <p className="text-white/80 text-lg font-medium leading-relaxed">
            Manage the entire platform ecosystem, monitor growth, and ensure operational excellence.
          </p>
        </div>
      </div>
      
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-4 sm:p-8 xl:p-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-crimson/5 rounded-full blur-[100px] pointer-events-none -translate-y-1/2 translate-x-1/3" />
        
        <div className="w-full max-w-[420px] relative z-10 flex flex-col items-center">
          <Suspense fallback={<div className="w-full bg-paper rounded-3xl shadow-elevated p-8 border border-border flex items-center justify-center">Loading...</div>}>
            <LoginForm forcedMode="super_admin" />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
