// Active roles. Legacy DB values (WAITER, KITCHEN_STAFF, BRANCH_ADMIN, ADMIN) are kept
// here so that any old JWT that hasn't been rotated yet still gets the right redirect.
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

  if (normalized === 'PLATFORM_ADMIN') return DASHBOARD_ROUTES.superAdmin;
  if (normalized === 'ADMIN') return DASHBOARD_ROUTES.admin;
  // Legacy BRANCH_ADMIN tokens → owner panel
  if (normalized === 'CAFE_OWNER' || normalized === 'BRANCH_ADMIN') return DASHBOARD_ROUTES.owner;
  // All staff variants (including legacy WAITER / KITCHEN_STAFF) → staff dashboard
  if (normalized === 'STAFF' || normalized === 'WAITER' || normalized === 'KITCHEN_STAFF') return DASHBOARD_ROUTES.staff;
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
