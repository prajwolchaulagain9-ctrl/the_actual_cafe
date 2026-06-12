'use client';

'use client';

import Link from 'next/link';
import { ChefHat, ClipboardList, LayoutGrid } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

const actions = [
  {
    title: 'POS',
    description: 'Create counter orders and send tickets to the kitchen.',
    href: '/staff/pos',
    icon: LayoutGrid,
  },
  {
    title: 'Kitchen',
    description: 'Track pending and preparing orders from the kitchen display.',
    href: '/staff/kitchen',
    icon: ChefHat,
  },
  {
    title: 'Orders',
    description: 'Review recent orders, tables, totals, and served status.',
    href: '/staff/orders',
    icon: ClipboardList,
  },
];

export default function StaffDashboardPage() {
  const role = useAuthStore((state) => state.user?.role);
  const canUseService = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'STAFF', 'WAITER'].includes(role);
  const canUseKitchen = !role || ['ADMIN', 'PLATFORM_ADMIN', 'CAFE_OWNER', 'STAFF', 'KITCHEN_STAFF'].includes(role);
  const visibleActions = actions.filter((action) => {
    if (action.href === '/staff/kitchen') return canUseKitchen;
    return canUseService;
  });

  return (
    <div className="p-4 md:p-8 h-full overflow-auto bg-paper">
      <div className="mb-6">
        <p className="text-sm font-semibold text-saffron uppercase tracking-wide">Staff dashboard</p>
        <h1 className="mt-1 text-2xl md:text-3xl font-bold text-ink">Service workspace</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">Open the operational view you need for orders, kitchen flow, or counter service.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {visibleActions.map((action) => (
          <Link key={action.href} href={action.href} className="bg-white border border-border rounded-lg p-5 shadow-sm hover:shadow-card transition-shadow">
            <div className="w-11 h-11 rounded-lg bg-forest-light text-forest flex items-center justify-center">
              <action.icon size={22} />
            </div>
            <h2 className="mt-4 font-bold text-lg text-ink">{action.title}</h2>
            <p className="mt-2 text-sm text-ink-soft">{action.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
