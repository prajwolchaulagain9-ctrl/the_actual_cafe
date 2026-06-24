import { create } from 'zustand';

export interface ActiveOrder {
  id: string;
  tableId: string;
  tableName: string;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'billed' | 'completed' | 'cancelled';
  items: any[];
  createdAt: string;
  updatedAt: string;
}

interface OrderState {
  activeOrders: ActiveOrder[];
  setOrders: (orders: ActiveOrder[]) => void;
  addOrder: (order: ActiveOrder) => void;
  updateOrder: (id: string, updates: Partial<ActiveOrder>) => void;
  removeOrder: (id: string) => void;
}

export const useOrderStore = create<OrderState>((set) => ({
  activeOrders: [],
  setOrders: (orders) => set({ activeOrders: orders }),
  addOrder: (order) => set((state) => ({ activeOrders: [order, ...state.activeOrders] })),
  updateOrder: (id, updates) => set((state) => ({
    activeOrders: state.activeOrders.map(o => o.id === id ? { ...o, ...updates } : o)
  })),
  removeOrder: (id) => set((state) => ({
    activeOrders: state.activeOrders.filter(o => o.id !== id)
  }))
}));
