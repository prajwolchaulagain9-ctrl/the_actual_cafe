export type AppRole = 'ADMIN' | 'PLATFORM_ADMIN' | 'CAFE_OWNER' | 'BRANCH_ADMIN' | 'STAFF' | 'WAITER' | 'KITCHEN_STAFF' | 'CUSTOMER';

export const DASHBOARD_ROUTES = {
  superAdmin: '/super-admin/dashboard',
  admin: '/admin/dashboard',
  owner: '/owner/dashboard',
  staff: '/staff/dashboard',
  customer: '/customer/dashboard',
} as const;

export function dashboardRouteForRole(role: AppRole | string | null | undefined): string {
  const normalized = role?.toUpperCase();

  // PLATFORM_ADMIN = system owner -> super-admin portal
  if (normalized === 'PLATFORM_ADMIN') return DASHBOARD_ROUTES.superAdmin;
  // ADMIN = per-cafe admin role
  if (normalized === 'ADMIN') return DASHBOARD_ROUTES.admin;
  if (normalized === 'CAFE_OWNER' || normalized === 'BRANCH_ADMIN') return DASHBOARD_ROUTES.owner;
  if (normalized === 'STAFF' || normalized === 'WAITER') return DASHBOARD_ROUTES.staff;
  if (normalized === 'KITCHEN_STAFF') return '/staff/kitchen';
  return DASHBOARD_ROUTES.customer;
}

const PLATFORM_ADMIN_LOGIN = process.env.NEXT_PUBLIC_PLATFORM_ADMIN_LOGIN || '/suhfaksfndjsafkja';

export function logoutRouteForRole(role: string | null | undefined, cafeLoginToken?: string | null): string {
  const normalized = role?.toUpperCase();
  if (normalized === 'PLATFORM_ADMIN') return PLATFORM_ADMIN_LOGIN;
  if (normalized && ['ADMIN', 'CAFE_OWNER', 'BRANCH_ADMIN', 'STAFF', 'WAITER', 'KITCHEN_STAFF'].includes(normalized)) {
    return cafeLoginToken ? `/cafe/${cafeLoginToken}` : '/auth/login';
  }
  return '/qr-gate';
}
