'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Home, LogIn, LogOut, ReceiptText, Store, UserRound } from 'lucide-react';
import { logout as logoutRequest } from '@/lib/services/authService';
import { useAuthStore } from '@/store/authStore';

type Props = {
  customerName?: string | null;
  cafeId?: string | null;
  lastOrderId?: string | null;
  tone?: 'light' | 'dark';
};

export default function CustomerAccountNav({ customerName, cafeId, lastOrderId, tone = 'light' }: Props) {
  const router = useRouter();
  const { logout } = useAuthStore();
  const isDark = tone === 'dark';
  const linkClass = isDark
    ? 'border-white/25 bg-white/15 text-white hover:bg-white/25'
    : 'border-border bg-white text-ink hover:bg-paper-dark';

  const handleLogout = async () => {
    try {
      await logoutRequest();
    } catch {
      // Clear local auth even if the server session has already expired.
    } finally {
      logout();
      router.push('/auth/login');
    }
  };

  if (!customerName) {
    return (
      <Link href="/auth/login" className={`min-h-11 px-3 rounded-lg border flex items-center gap-2 text-sm font-semibold ${linkClass}`}>
        <LogIn size={16} />
        <span>Sign in</span>
      </Link>
    );
  }

  return (
    <nav className="flex items-center gap-2 overflow-x-auto" aria-label="Customer navigation">
      <div className={`min-h-11 max-w-[38vw] px-3 rounded-lg border flex items-center gap-2 text-sm font-semibold shrink-0 ${linkClass}`}>
        <UserRound size={16} className="shrink-0" />
        <span className="truncate">{customerName}</span>
      </div>
      <Link href="/customer/dashboard" className={`min-h-11 min-w-11 rounded-lg border flex items-center justify-center shrink-0 ${linkClass}`} aria-label="Customer dashboard">
        <Home size={17} />
      </Link>
      <Link href="/customer/dashboard#cafes" className={`min-h-11 min-w-11 rounded-lg border flex items-center justify-center shrink-0 ${linkClass}`} aria-label="Choose cafe">
        <Store size={17} />
      </Link>
      {cafeId && (
        <Link href={`/customer/cafes/${cafeId}/menu`} className={`min-h-11 px-3 rounded-lg border flex items-center justify-center text-sm font-semibold shrink-0 ${linkClass}`}>
          Menu
        </Link>
      )}
      <Link href="/customer/orders" className={`min-h-11 min-w-11 rounded-lg border flex items-center justify-center shrink-0 ${linkClass}`} aria-label="Order history">
        <ReceiptText size={17} />
      </Link>
      {lastOrderId && (
        <Link href={`/menu/track/${lastOrderId}`} className={`min-h-11 px-3 rounded-lg border flex items-center justify-center text-sm font-semibold shrink-0 ${linkClass}`}>
          Track
        </Link>
      )}
      <button onClick={handleLogout} className={`min-h-11 min-w-11 rounded-lg border flex items-center justify-center shrink-0 ${linkClass}`} aria-label="Logout">
        <LogOut size={17} />
      </button>
    </nav>
  );
}
