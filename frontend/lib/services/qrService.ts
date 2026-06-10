import api from '@/lib/api';
import type { CafePublic, PublicTable } from '@/lib/services/cafeService';

export interface QrResolveResponse {
  cafe: CafePublic;
  table: PublicTable;
  customer_url: string;
  qr_token: string;
}

export interface QrRegenerateResponse {
  table_id: string;
  qr_token: string;
  customer_url: string;
}

export async function resolveQr(qrToken: string): Promise<QrResolveResponse> {
  const res = await api.get(`/qr/${qrToken}`);
  return res.data;
}

export async function regenerateTableQr(tableId: string): Promise<QrRegenerateResponse> {
  const res = await api.post(`/tables/${tableId}/regenerate-qr`);
  return res.data;
}
