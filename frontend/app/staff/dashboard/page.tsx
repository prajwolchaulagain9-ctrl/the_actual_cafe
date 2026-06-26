'use client';

import Link from 'next/link';
import { ChefHat, ClipboardList, LayoutGrid, ArrowRight } from 'lucide-react';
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
    <div className="p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto pb-20 font-jakarta">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold text-saffron uppercase tracking-widest">Service workspace</p>
        <h1 className="text-3xl md:text-4xl font-bold text-ink font-fraunces leading-tight">
          Welcome back
        </h1>
        <p className="text-sm text-ink-soft mt-1 max-w-xl">
          Open the operational view you need for orders, kitchen flow, or counter service.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {visibleActions.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="bg-white border border-border rounded-2xl p-6 shadow-card hover:shadow-lg transition-shadow cursor-pointer flex flex-col"
          >
            <div className="w-14 h-14 rounded-2xl bg-saffron-light flex items-center justify-center">
              <action.icon size={26} className="text-saffron" />
            </div>
            <h2 className="text-xl font-bold text-ink mt-4">{action.title}</h2>
            <p className="text-sm text-ink-soft mt-2 flex-1">{action.description}</p>
            <div className="flex justify-end mt-5">
              <ArrowRight size={20} className="text-saffron" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
