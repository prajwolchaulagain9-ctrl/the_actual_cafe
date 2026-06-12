import { create } from 'zustand';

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

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLocked: false,
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setLocked: (locked) => set({ isLocked: locked }),
  logout: () => {
    set({ user: null, isAuthenticated: false, isLocked: false });
  },
}));
