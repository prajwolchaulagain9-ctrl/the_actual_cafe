import { create } from 'zustand';
import { ToastType } from '@/components/shared/Toast';

export interface Notification {
  id: string;
  message: string;
  type: ToastType;
}

interface NotificationState {
  notifications: Notification[];
  addNotification: (message: string, type: ToastType) => void;
  removeNotification: (id: string) => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  addNotification: (message, type) => {
    const id = crypto.randomUUID();
    set((state) => ({
      notifications: [...state.notifications, { id, message, type }]
    }));
  },
  removeNotification: (id) => set((state) => ({
    notifications: state.notifications.filter((n) => n.id !== id)
  }))
}));
