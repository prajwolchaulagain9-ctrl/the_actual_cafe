import { create } from 'zustand';
import type { Item } from '@/components/shared/ItemCard';

interface PosItem extends Item {
  qty: number;
}

interface PosState {
  items: PosItem[];
  addItem: (item: Item, qty?: number) => void;
  removeItem: (itemId: string) => void;
  updateQty: (itemId: string, qty: number) => void;
  clearCart: () => void;
  getTotalPrice: () => number;
}

export const usePosStore = create<PosState>()((set, get) => ({
  items: [],
  addItem: (item, qty = 1) => {
    set((state) => {
      const existing = state.items.find((row) => row.id === item.id);
      if (existing) {
        return {
          items: state.items.map((row) =>
            row.id === item.id ? { ...row, qty: row.qty + qty } : row
          ),
        };
      }
      return { items: [...state.items, { ...item, qty }] };
    });
  },
  removeItem: (itemId) => set((state) => ({ items: state.items.filter((row) => row.id !== itemId) })),
  updateQty: (itemId, qty) => set((state) => ({
    items: state.items.map((row) => (row.id === itemId ? { ...row, qty } : row)),
  })),
  clearCart: () => set({ items: [] }),
  getTotalPrice: () => get().items.reduce((total, item) => total + item.price * item.qty, 0),
}));
