import Cookies from 'js-cookie';

export interface TokenPayload {
  sub: string;
  role: 'ADMIN' | 'PLATFORM_ADMIN' | 'CAFE_OWNER' | 'STAFF' | 'WAITER' | 'KITCHEN_STAFF' | 'CUSTOMER';
  exp: number;
  [key: string]: unknown;
}

export function decodeJwt(token: string): TokenPayload | null {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function getSession(): TokenPayload | null {
  const token = Cookies.get('access_token');
  if (!token) return null;
  const decoded = decodeJwt(token);
  if (!decoded || (decoded.exp && decoded.exp * 1000 < Date.now())) return null;
  return decoded;
}

export function hasRole(requiredRoles: string[]): boolean {
  const session = getSession();
  if (!session) return false;
  return requiredRoles.includes(session.role);
}
