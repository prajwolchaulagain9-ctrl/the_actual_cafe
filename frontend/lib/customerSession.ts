'use client';

export function getGuestSessionId(): string {
  const key = 'cafepro-guest-session';
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const id = `guest:${crypto.randomUUID()}`;
  sessionStorage.setItem(key, id);
  return id;
}

export function setQrContext(cafeId: string, tableId: string, qrToken: string): void {
  sessionStorage.setItem('cafepro-qr-context', JSON.stringify({ cafeId, tableId, qrToken }));
}

export function getQrContext(): { cafeId: string; tableId: string; qrToken: string } | null {
  const raw = sessionStorage.getItem('cafepro-qr-context');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
