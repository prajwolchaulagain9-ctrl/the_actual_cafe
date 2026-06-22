'use client';

export const QR_SESSION_KEY = 'swadsync_scan_session';
export const SESSION_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface QrSession {
  tableId: string;
  qrToken: string;
  expiresAt: number;
}

export function storeScanSession(tableId: string, qrToken: string): void {
  if (typeof window === 'undefined') return;
  const session: QrSession = { tableId, qrToken, expiresAt: Date.now() + SESSION_DURATION_MS };
  localStorage.setItem(QR_SESSION_KEY, JSON.stringify(session));
}

export function getScanSession(): QrSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(QR_SESSION_KEY);
    if (!raw) return null;
    const session: QrSession = JSON.parse(raw);
    if (session.expiresAt < Date.now()) {
      localStorage.removeItem(QR_SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function clearScanSession(): void {
  if (typeof window !== 'undefined') localStorage.removeItem(QR_SESSION_KEY);
}

export function sessionMinutesLeft(): number {
  const s = getScanSession();
  if (!s) return 0;
  return Math.max(0, Math.floor((s.expiresAt - Date.now()) / 60000));
}
