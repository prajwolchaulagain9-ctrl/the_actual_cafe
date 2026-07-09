import api from '@/lib/api';

export type OrderType = 'dine_in' | 'takeaway';
export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'billed' | 'completed' | 'cancelled';
export type OrderItemStatus = 'pending' | 'preparing' | 'ready' | 'served';
export type PaymentMethod = 'cash' | 'card' | 'esewa' | 'khalti' | 'khata' | 'bank';
export type PaymentStatus = 'paid' | 'unpaid' | 'partial';

export interface OrderItemCreate {
  menu_item_id: string;
  quantity: number;
  special_instructions?: string;
}

export interface OrderCreate {
  table_id?: string;
  qr_token?: string;
  customer_session_id?: string;
  guest_session_id?: string;
  order_type: OrderType;
  notes?: string;
  kitchen_notes?: string;
  customer_phone?: string;
  redeem_points?: number;
  discount_code?: string;
  items: OrderItemCreate[];
}

export interface OrderItemResponse {
  id: string;
  menu_item_id: string;
  name_en: string | null;
  quantity: number;
  unit_price: string;
  subtotal: string;
  special_instructions: string | null;
  status: OrderItemStatus;
}

export interface OrderResponse {
  id: string;
  table_id: string | null;
  table_name: string | null;
  waiter_id: string | null;
  customer_user_id: string | null;
  customer_session_id: string | null;
  guest_session_id: string | null;
  review_id: string | null;
  status: OrderStatus;
  order_type: OrderType;
  notes: string | null;
  kitchen_notes: string | null;
  subtotal: string;
  vat_amount: string;
  discount_amount: string;
  loyalty_discount_amount: string;
  loyalty_points_redeemed: number;
  loyalty_points_earned: number;
  grand_total: string;
  bill_number: string | null;
  payment_method: string | null;
  payment_status: string | null;
  billed_at: string | null;
  created_at: string;
  items: OrderItemResponse[];
}

export async function createOrder(payload: OrderCreate): Promise<OrderResponse> {
  const res = await api.post('/orders', payload);
  return res.data;
}

export async function getMyOrder(orderId: string): Promise<OrderResponse> {
  const res = await api.get(`/orders/me/${orderId}`);
  return res.data;
}

export async function getGuestOrder(orderId: string, guestSessionId: string): Promise<OrderResponse> {
  const res = await api.get(`/orders/guest/${orderId}`, { params: { guest_session_id: guestSessionId } });
  return res.data;
}

export async function listMyOrders(status?: string): Promise<OrderResponse[]> {
  const res = await api.get('/orders/me', { params: status ? { status } : {} });
  return res.data;
}

export async function getOrder(orderId: string): Promise<OrderResponse> {
  const res = await api.get(`/orders/${orderId}`);
  return res.data;
}

export async function listOrders(status?: string): Promise<OrderResponse[]> {
  const res = await api.get('/orders', { params: status ? { status } : {} });
  return res.data;
}

export async function listRecentOrders(params?: { status?: string; limit?: number }): Promise<OrderResponse[]> {
  const res = await api.get('/orders', { params });
  return res.data;
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<OrderResponse> {
  const res = await api.patch(`/orders/${orderId}/status`, { status });
  return res.data;
}

export async function payOrder(orderId: string, paymentMethod: PaymentMethod, paymentStatus: PaymentStatus = 'paid'): Promise<OrderResponse> {
  const res = await api.patch(`/orders/${orderId}/pay`, { payment_method: paymentMethod, payment_status: paymentStatus });
  return res.data;
}

export async function removeOrderItem(orderId: string, itemId: string): Promise<OrderResponse> {
  const res = await api.delete(`/orders/${orderId}/items/${itemId}`);
  return res.data;
}

export async function updateOrderItemQty(orderId: string, itemId: string, quantity: number): Promise<OrderResponse> {
  const res = await api.patch(`/orders/${orderId}/items/${itemId}`, { quantity });
  return res.data;
}

export async function updateOrderItemStatus(orderId: string, itemId: string, status: OrderItemStatus): Promise<OrderResponse> {
  const res = await api.patch(`/orders/${orderId}/items/${itemId}/status`, { status });
  return res.data;
}

export async function callWaiter(orderId: string, guestSessionId?: string): Promise<{ ok: boolean; message: string }> {
  const res = await api.post(`/orders/${orderId}/call-waiter`, undefined, {
    params: guestSessionId ? { guest_session_id: guestSessionId } : undefined,
  });
  return res.data;
}
