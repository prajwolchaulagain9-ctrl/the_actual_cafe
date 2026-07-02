import api from '@/lib/api';

export type OrderType = 'dine_in' | 'takeaway';
export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'billed' | 'completed' | 'cancelled';
// Must stay in sync with backend OrderItemStatus enum (no 'cancelled' value)
export type OrderItemStatus = 'pending' | 'preparing' | 'ready' | 'served';
// Must stay in sync with backend PaymentMethod enum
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

// POST /api/v1/orders  — public endpoint, works with qr_token cookie auth
export async function createOrder(payload: OrderCreate): Promise<OrderResponse> {
  const res = await api.post('/orders', payload);
  return res.data;
}

// GET /api/v1/orders/me/:id  — current customer's own order
export async function getMyOrder(orderId: string): Promise<OrderResponse> {
  const res = await api.get(`/orders/me/${orderId}`);
  return res.data;
}

// GET /api/v1/orders/guest/:id — QR guest order tracking
export async function getGuestOrder(orderId: string, guestSessionId: string): Promise<OrderResponse> {
  const res = await api.get(`/orders/guest/${orderId}`, { params: { guest_session_id: guestSessionId } });
  return res.data;
}

// GET /api/v1/orders/me  — current customer's order history
export async function listMyOrders(status?: string): Promise<OrderResponse[]> {
  const res = await api.get('/orders/me', { params: status ? { status } : {} });
  return res.data;
}

// GET /api/v1/orders/:id  — staff/admin only
export async function getOrder(orderId: string): Promise<OrderResponse> {
  const res = await api.get(`/orders/${orderId}`);
  return res.data;
}

// GET /api/v1/orders  — staff/admin only
export async function listOrders(status?: string): Promise<OrderResponse[]> {
  const res = await api.get('/orders', { params: status ? { status } : {} });
  return res.data;
}

export async function listRecentOrders(params?: { status?: string; limit?: number }): Promise<OrderResponse[]> {
  const res = await api.get('/orders', { params });
  return res.data;
}

// PATCH /api/v1/orders/:id/status
export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<OrderResponse> {
  const res = await api.patch(`/orders/${orderId}/status`, { status });
  return res.data;
}

// PATCH /api/v1/orders/:id/pay — cashier marks order completed with payment
export async function payOrder(orderId: string, paymentMethod: PaymentMethod, paymentStatus: PaymentStatus = 'paid'): Promise<OrderResponse> {
  const res = await api.patch(`/orders/${orderId}/pay`, { payment_method: paymentMethod, payment_status: paymentStatus });
  return res.data;
}

// DELETE /api/v1/orders/:id/items/:itemId — waiter removes a single item
export async function removeOrderItem(orderId: string, itemId: string): Promise<OrderResponse> {
  const res = await api.delete(`/orders/${orderId}/items/${itemId}`);
  return res.data;
}

// PATCH /api/v1/orders/:id/items/:itemId — waiter updates item quantity
export async function updateOrderItemQty(orderId: string, itemId: string, quantity: number): Promise<OrderResponse> {
  const res = await api.patch(`/orders/${orderId}/items/${itemId}`, { quantity });
  return res.data;
}

// POST /api/v1/orders/:id/call-waiter — customer or QR guest notifies waiter
export async function callWaiter(orderId: string, guestSessionId?: string): Promise<{ ok: boolean; message: string }> {
  const res = await api.post(`/orders/${orderId}/call-waiter`, undefined, {
    params: guestSessionId ? { guest_session_id: guestSessionId } : undefined,
  });
  return res.data;
}
