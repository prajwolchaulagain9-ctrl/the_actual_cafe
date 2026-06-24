'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { logoutRouteForRole } from '@/lib/routes';

export default function SessionManager() {
  const router = useRouter();
  const { logout } = useAuthStore();

  useEffect(() => {
    const handleSessionExpired = () => {
      const role = useAuthStore.getState().user?.role;
      const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
      logout();
      router.push(logoutRouteForRole(role, cafeLoginToken));
      alert('Your session has expired. Please log in again.');
    };

    window.addEventListener('session_expired', handleSessionExpired);
    return () => window.removeEventListener('session_expired', handleSessionExpired);
  }, [logout, router]);

  return null;
}


