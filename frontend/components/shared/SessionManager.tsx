'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';

export default function SessionManager() {
  const router = useRouter();
  const { logout } = useAuthStore();

  useEffect(() => {
    const handleSessionExpired = () => {
      logout();
      router.push('/auth/login');
      alert('Your session has expired. Please log in again.');
    };

    window.addEventListener('session_expired', handleSessionExpired);
    return () => window.removeEventListener('session_expired', handleSessionExpired);
  }, [logout, router]);

  return null;
}
