import api from '@/lib/api';

export type ReviewStatus = 'pending' | 'published' | 'hidden';

export interface Review {
  id: string;
  cafe_id: string;
  customer_user_id: string;
  order_id: string | null;
  menu_item_id: string | null;
  rating: number;
  comment: string;
  status: ReviewStatus;
  owner_reply: string | null;
  replied_by_id: string | null;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
  customer_name: string | null;
}

export interface ReviewPayload {
  cafe_id: string;
  order_id?: string | null;
  menu_item_id?: string | null;
  rating: number;
  comment: string;
}

export async function listReviews(params?: { cafe_id?: string; status?: ReviewStatus }): Promise<Review[]> {
  const res = await api.get('/reviews', { params });
  return res.data;
}

export async function createReview(payload: ReviewPayload): Promise<Review> {
  const res = await api.post('/reviews', payload);
  return res.data;
}

export async function moderateReview(id: string, status: ReviewStatus): Promise<Review> {
  const res = await api.patch(`/reviews/${id}/moderation`, { status });
  return res.data;
}

export async function replyToReview(id: string, owner_reply: string): Promise<Review> {
  const res = await api.post(`/reviews/${id}/reply`, { owner_reply });
  return res.data;
}
