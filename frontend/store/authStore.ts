import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { logout as apiLogout } from '@/lib/services/authService';
import { useCartStore } from '@/store/cartStore';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'PLATFORM_ADMIN' | 'CAFE_OWNER' | 'STAFF' | 'WAITER' | 'KITCHEN_STAFF' | 'CASHIER' | 'CUSTOMER';
  cafe_id?: string | null;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLocked: boolean;
  cafeLoginToken: string | null;
  setUser: (user: User | null) => void;
  setCafeLoginToken: (token: string | null) => void;
  setLocked: (locked: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLocked: false,
      cafeLoginToken: null,
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setCafeLoginToken: (token) => set({ cafeLoginToken: token }),
      setLocked: (locked) => set({ isLocked: locked }),
      logout: () => {
        // Best-effort server-side session cleanup (blacklists refresh token).
        // Fire-and-forget — we clear local state immediately regardless.
        apiLogout().catch(() => undefined);
        set({ user: null, isAuthenticated: false, isLocked: false, cafeLoginToken: null });
        useCartStore.getState().clearCart();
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



