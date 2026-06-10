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

export async function listInventory(): Promise<InventoryItem[]> {
  const res = await api.get('/inventory');
  return res.data;
}
