'use client';

export function getGuestSessionId(): string {
  const key = 'swadlink-guest-session';
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const id = `guest:${crypto.randomUUID()}`;
  sessionStorage.setItem(key, id);
  return id;
}

export function getExistingGuestSessionId(): string | null {
  return sessionStorage.getItem('swadlink-guest-session');
}

export function setQrContext(tableId: string, qrToken: string): void {
  sessionStorage.setItem('swadlink-qr-context', JSON.stringify({ tableId, qrToken }));
}

export function getQrContext(): { tableId: string; qrToken: string } | null {
  const raw = sessionStorage.getItem('swadlink-qr-context');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getScanReplayKey(tableId: string, qrToken: string): string {
  return `swadlink-scan-replayed:${tableId}:${qrToken}`;
}

export function hasReplayedScan(tableId: string, qrToken: string): boolean {
  return sessionStorage.getItem(getScanReplayKey(tableId, qrToken)) === '1';
}

export function markReplayedScan(tableId: string, qrToken: string): void {
  sessionStorage.setItem(getScanReplayKey(tableId, qrToken), '1');
}

const LOCALE_KEY = 'swadlink-locale';

export function getSelectedLocale(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(LOCALE_KEY);
}

export function setSelectedLocale(locale: string): void {
  sessionStorage.setItem(LOCALE_KEY, locale);
}

