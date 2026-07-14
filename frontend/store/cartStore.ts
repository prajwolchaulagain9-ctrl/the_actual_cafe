import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Item } from '@/components/shared/ItemCard';

interface CartItem extends Item {
  qty: number;
  specialInstructions?: string;
}

interface CartState {
  items: CartItem[];
  cafeId: string | null;
  tableId: string | null;
  qrToken: string | null;
  lastOrderId: string | null;
  setCafeId: (cafeId: string | null) => void;
  setContext: (context: { tableId?: string | null; qrToken?: string | null }) => void;
  setLastOrderId: (orderId: string | null) => void;
  addItem: (item: Item, qty?: number) => void;
  removeItem: (itemId: string) => void;
  updateQty: (itemId: string, qty: number) => void;
  updateInstructions: (itemId: string, instructions: string) => void;
  clearCart: () => void;
  getTotalItems: () => number;
  getTotalPrice: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      cafeId: null,
      tableId: null,
      qrToken: null,
      lastOrderId: null,
      setCafeId: (cafeId) => set((state) => {
        if (state.cafeId && cafeId && state.cafeId !== cafeId) {
          return { cafeId, items: [] };
        }
        return { cafeId };
      }),
      setContext: (context) => set((state) => {
        const nextTableId = context.tableId !== undefined ? context.tableId : state.tableId;
        const nextQrToken = context.qrToken !== undefined ? context.qrToken : state.qrToken;
        const contextChanged =
          (state.tableId !== null || state.qrToken !== null) &&
          (state.tableId !== nextTableId || state.qrToken !== nextQrToken);

        return {
          tableId: nextTableId,
          qrToken: nextQrToken,
          items: contextChanged ? [] : state.items,
        };
      }),
      setLastOrderId: (orderId) => set({ lastOrderId: orderId }),
      addItem: (item, qty = 1) => {
        set((state) => {
          const existing = state.items.find((i) => i.id === item.id);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.id === item.id ? { ...i, qty: i.qty + qty } : i
              ),
            };
          }
          return { items: [...state.items, { ...item, qty }] };
        });
      },
      removeItem: (itemId) => {
        set((state) => ({ items: state.items.filter((i) => i.id !== itemId) }));
      },
      updateQty: (itemId, qty) => {
        if (qty <= 0) {
          set((state) => ({ items: state.items.filter((i) => i.id !== itemId) }));
          return;
        }
        set((state) => ({
          items: state.items.map((i) => (i.id === itemId ? { ...i, qty } : i)),
        }));
      },
      updateInstructions: (itemId, instructions) => {
        set((state) => ({
          items: state.items.map((i) =>
            i.id === itemId ? { ...i, specialInstructions: instructions } : i
          ),
        }));
      },
      clearCart: () => set({ items: [] }),
      getTotalItems: () => get().items.reduce((total, item) => total + item.qty, 0),
      getTotalPrice: () => get().items.reduce((total, item) => total + item.price * item.qty, 0),
    }),
    {
      name: 'swadlink-cart-storage',
      // localStorage keeps the cart in sync across browser tabs and
      // survives page refreshes. Cart is cleared explicitly on order placement.
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' ? localStorage : sessionStorage
      ),
    }
  )
);
