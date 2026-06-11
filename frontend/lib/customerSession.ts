'use client';

export function getGuestSessionId(): string {
  const key = 'swad-sync-guest-session';
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const id = `guest:${crypto.randomUUID()}`;
  sessionStorage.setItem(key, id);
  return id;
}

export function getExistingGuestSessionId(): string | null {
  return sessionStorage.getItem('swad-sync-guest-session');
}

export function setQrContext(cafeId: string, tableId: string, qrToken: string): void {
  sessionStorage.setItem('swad-sync-qr-context', JSON.stringify({ cafeId, tableId, qrToken }));
}

export function getQrContext(): { cafeId: string; tableId: string; qrToken: string } | null {
  const raw = sessionStorage.getItem('swad-sync-qr-context');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
