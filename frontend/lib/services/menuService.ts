import api from '@/lib/api';

export interface Category {
  id: string;
  name_en: string;
  name_ne: string;
  sort_order: number;
  is_active: boolean;
  translated_name?: string | null;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name_en: string;
  name_ne: string;
  description_en: string | null;
  price: number;
  image_url: string | null;
  image_public_id?: string | null;
  is_available: boolean;
  is_featured: boolean;
  is_todays_special: boolean;
  special_note: string | null;
  special_event_name?: string | null;
  special_discount_type?: 'percentage' | 'flat' | null;
  special_discount_value?: number | string | null;
  special_starts_at?: string | null;
  special_ends_at?: string | null;
  is_special_active?: boolean;
  special_discount_amount?: number | string;
  effective_price?: number | string | null;
  preparation_time_mins: number;
  translated_name?: string | null;
  translated_description?: string | null;
}

export type CategoryResponse = Category;
export type MenuItemResponse = Omit<MenuItem, 'price'> & { price: number | string };

// ── Categories ──────────────────────────────────────────────────────────────
export async function fetchCategories(): Promise<Category[]> {
  const res = await api.get('/menu/categories');
  return res.data;
}

export const listCategories = fetchCategories;

export async function createCategory(data: Omit<Category, 'id'>): Promise<Category> {
  const res = await api.post('/menu/categories', data);
  return res.data;
}

export async function updateCategory(id: string, data: Partial<Omit<Category, 'id'>>): Promise<Category> {
  const res = await api.put(`/menu/categories/${id}`, data);
  return res.data;
}

export async function deleteCategory(id: string): Promise<void> {
  await api.delete(`/menu/categories/${id}`);
}

// ── Menu Items ──────────────────────────────────────────────────────────────
export async function fetchAllItems(): Promise<MenuItem[]> {
  const res = await api.get('/menu/items', { params: { available_only: false } });
  return res.data;
}

export async function listMenuItems(): Promise<MenuItemResponse[]> {
  const res = await api.get('/menu/items');
  return res.data;
}

export async function createMenuItem(data: Omit<MenuItem, 'id'>): Promise<MenuItem> {
  const res = await api.post('/menu/items', data);
  return res.data;
}

export async function updateMenuItem(id: string, data: Partial<Omit<MenuItem, 'id'>>): Promise<MenuItem> {
  const res = await api.put(`/menu/items/${id}`, data);
  return res.data;
}

export async function deleteMenuItem(id: string): Promise<void> {
  await api.delete(`/menu/items/${id}`);
}

export async function toggleMenuItem(id: string, is_available: boolean): Promise<MenuItem> {
  const res = await api.patch(`/menu/items/${id}/toggle`, { is_available });
  return res.data;
}

export type MenuItemSpecialPayload = Pick<
  MenuItem,
  | 'is_todays_special'
  | 'special_note'
  | 'special_event_name'
  | 'special_discount_type'
  | 'special_discount_value'
  | 'special_starts_at'
  | 'special_ends_at'
>;

export async function updateItemSpecial(id: string, payload: MenuItemSpecialPayload): Promise<MenuItem> {
  const res = await api.patch(`/menu/items/${id}/special`, payload);
  return res.data;
}

export async function toggleTodaysSpecial(id: string, is_todays_special: boolean, special_note?: string | null): Promise<MenuItem> {
  return updateItemSpecial(id, { is_todays_special, special_note: special_note ?? null });
}

// ── Cloudinary Upload ────────────────────────────────────────────────────────
export interface UploadSignature {
  cloud_name: string;
  api_key: string;
  timestamp: number;
  folder: string;
  signature: string;
}

export async function getUploadSignature(): Promise<UploadSignature> {
  const res = await api.get('/menu/upload-signature');
  return res.data;
}

export async function uploadToCloudinary(file: File, sig: UploadSignature): Promise<{ secure_url: string; public_id: string }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sig.api_key);
  formData.append('timestamp', String(sig.timestamp));
  formData.append('signature', sig.signature);
  formData.append('folder', sig.folder);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err?.error?.message || 'Upload failed');
  }

  return res.json();
}
