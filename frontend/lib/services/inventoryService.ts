import api from '@/lib/api';

export interface InventoryItem {
  id: string;
  cafe_id: string;
  name: string;
  unit: string;
  current_stock: number | string;
  min_threshold: number | string;
  cost_per_unit: number | string;
}

export interface InventoryPayload {
  cafe_id?: string;
  name: string;
  unit: string;
  current_stock: number;
  min_threshold: number;
  cost_per_unit: number;
}

export async function listInventory(): Promise<InventoryItem[]> {
  const res = await api.get('/inventory');
  return res.data;
}

export async function createInventory(payload: InventoryPayload): Promise<InventoryItem> {
  const res = await api.post('/inventory', payload);
  return res.data;
}

export async function updateInventory(id: string, payload: Partial<InventoryPayload>): Promise<InventoryItem> {
  const res = await api.put(`/inventory/${id}`, payload);
  return res.data;
}

export async function updateInventoryStock(id: string, currentStock: number): Promise<InventoryItem> {
  const res = await api.patch(`/inventory/${id}/stock`, { current_stock: currentStock });
  return res.data;
}
