export type AppRole = 'ADMIN' | 'PLATFORM_ADMIN' | 'CAFE_OWNER' | 'STAFF' | 'WAITER' | 'KITCHEN_STAFF' | 'CUSTOMER';

export const DASHBOARD_ROUTES = {
  admin: '/admin/dashboard',
  owner: '/owner/dashboard',
  staff: '/staff/dashboard',
  customer: '/customer/dashboard',
} as const;

export function dashboardRouteForRole(role: AppRole | string | null | undefined): string {
  const normalized = role?.toUpperCase();

  if (normalized === 'ADMIN' || normalized === 'PLATFORM_ADMIN') return DASHBOARD_ROUTES.admin;
  if (normalized === 'CAFE_OWNER') return DASHBOARD_ROUTES.owner;
  if (normalized === 'STAFF' || normalized === 'WAITER') return DASHBOARD_ROUTES.staff;
  if (normalized === 'KITCHEN_STAFF') return '/staff/kitchen';
  return DASHBOARD_ROUTES.customer;
}
