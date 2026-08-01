import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { dashboardRouteForRole } from './lib/routes';

type MiddlewareTokenPayload = {
  exp?: number;
  role?: string;
  typ?: string;
  force_password_change?: boolean;
};

type JwtHeader = {
  alg?: string;
  typ?: string;
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Marketing pages and public utility routes — no auth check required.
  // NOTE: /suhfaksfndjsafkja is the hidden super-admin login page; it must be public
  // so an unauthenticated PLATFORM_ADMIN can reach it.
  const PUBLIC_PATHS = [
    '/auth',
    '/cafe',
    '/qr-gate',
    '/_next',
    '/favicon.ico',
    // Marketing pages
    '/features',
    '/how-it-works',
    '/contact',
    '/terms',
    '/privacy',
    '/pricing',        // page still exists even though nav no longer links to it
    '/request-cafe',
    // Hidden super-admin login — must be reachable without a token
    '/suhfaksfndjsafkja',
  ];
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (pathname === '/') return NextResponse.next();

  const token = request.cookies.get('access_token')?.value;
  let role: string | null = null;
  let forcePasswordChange = false;

  if (token) {
    const decoded = await getVerifiedPayload(token);
    if (decoded?.exp && decoded.exp * 1000 > Date.now()) {
      role = decoded.role ? decoded.role.toUpperCase() : null;
      forcePasswordChange = decoded.force_password_change === true;
    }
  }

  // Force password change redirect — allow only the set-password page and API calls
  if (forcePasswordChange && !pathname.startsWith('/auth/set-password')) {
    return NextResponse.redirect(new URL('/auth/set-password', request.url));
  }

  if (pathname.startsWith('/super-admin')) {
    if (role !== 'PLATFORM_ADMIN') {
      return NextResponse.redirect(new URL('/auth/login', request.url));
    }
  }

  if (pathname.startsWith('/admin')) {
    if (role !== 'ADMIN' && role !== 'PLATFORM_ADMIN' && role !== 'CAFE_OWNER') {
      return NextResponse.redirect(new URL('/auth/login', request.url));
    }
  }

  if (pathname.startsWith('/owner')) {
    if (role !== 'CAFE_OWNER' && role !== 'BRANCH_ADMIN') {
      return NextResponse.redirect(new URL('/auth/login', request.url));
    }
  }

  if (pathname.startsWith('/staff')) {
    if (!['STAFF', 'WAITER', 'KITCHEN_STAFF', 'CASHIER', 'CAFE_OWNER', 'BRANCH_ADMIN', 'ADMIN', 'PLATFORM_ADMIN'].includes(role || '')) {
      return NextResponse.redirect(new URL('/auth/login', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|sw.js).*)'],
};

async function getVerifiedPayload(token: string): Promise<MiddlewareTokenPayload | null> {
  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') return null;
    return decodeJwt(token);
  }

  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const decodedHeader = decodeJwtPart<JwtHeader>(header);
  if (!decodedHeader || decodedHeader.alg !== 'HS256') return null;

  const expectedSignature = await signHs256(`${header}.${payload}`, secret);
  if (!timingSafeEqual(signature, expectedSignature)) return null;
  return decodeJwtPart(payload);
}

function decodeJwt(token: string): MiddlewareTokenPayload | null {
  try {
    const base64Url = token.split('.')[1];
    return decodeJwtPart(base64Url);
  } catch {
    return null;
  }
}

function decodeJwtPart<T = MiddlewareTokenPayload>(base64Url: string): T | null {
  try {
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

async function signHs256(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return base64UrlEncode(new Uint8Array(signature));
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function timingSafeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  // Always include a length mismatch as a diff bit — never short-circuit.
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < maxLen; i += 1) {
    // charCodeAt returns NaN for out-of-bounds, which XORs to non-zero.
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

