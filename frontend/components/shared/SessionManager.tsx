'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { getMe } from '@/lib/services/authService';
import { logoutRouteForRole } from '@/lib/routes';

export default function SessionManager() {
  const router = useRouter();
  const { logout, clearAuth } = useAuthStore();
  const validated = useRef(false);

  useEffect(() => {
    if (validated.current) return;
    validated.current = true;

    const isAuthed = useAuthStore.getState().isAuthenticated;
    if (isAuthed) {
      getMe().catch(() => {
        clearAuth();
      });
    }

    const handleSessionExpired = () => {
      const role = useAuthStore.getState().user?.role;
      const cafeLoginToken = useAuthStore.getState().cafeLoginToken;
      logout();
      router.push(logoutRouteForRole(role, cafeLoginToken));
    };

    window.addEventListener('session_expired', handleSessionExpired);
    return () => window.removeEventListener('session_expired', handleSessionExpired);
  }, [logout, clearAuth, router]);

  return null;
}


