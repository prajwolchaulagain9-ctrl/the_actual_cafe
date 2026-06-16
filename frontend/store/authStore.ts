import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { logout as apiLogout } from '@/lib/services/authService';

interface User {
  id: string;
  cafe_id?: string | null;
  name: string;
  email: string;
  role: 'ADMIN' | 'PLATFORM_ADMIN' | 'CAFE_OWNER' | 'STAFF' | 'WAITER' | 'KITCHEN_STAFF' | 'CUSTOMER';
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLocked: boolean;
  setUser: (user: User | null) => void;
  setLocked: (locked: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLocked: false,
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setLocked: (locked) => set({ isLocked: locked }),
      logout: () => {
        // Best-effort server-side session cleanup (blacklists refresh token).
        // Fire-and-forget — we clear local state immediately regardless.
        apiLogout().catch(() => undefined);
        set({ user: null, isAuthenticated: false, isLocked: false });
      },
    }),
    {
      name: 'cafepro-auth',
      // localStorage so auth state survives page refreshes and is shared
      // across tabs. Actual authority is the HttpOnly access_token cookie;
      // this store is UI state only.
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' ? localStorage : sessionStorage
      ),
    }
  )
);
