import api from '@/lib/api';

export interface Table {
  id: string;
  name: string;
  capacity: number;
  floor: string | null;
  status: string;
  qr_token: string;
  qr_code_url: string | null;
}

export interface TablePayload {
  name: string;
  capacity: number;
  floor?: string | null;
}

export async function listTables(): Promise<Table[]> {
  const res = await api.get('/tables');
  return res.data;
}

export async function createTable(payload: TablePayload): Promise<Table> {
  const res = await api.post('/tables', payload);
  return res.data;
}

export async function updateTable(id: string, payload: Partial<TablePayload>): Promise<Table> {
  const res = await api.put(`/tables/${id}`, payload);
  return res.data;
}
