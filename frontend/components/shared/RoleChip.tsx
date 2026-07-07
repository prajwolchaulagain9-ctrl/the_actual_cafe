interface RoleChipProps {
  role: 'ADMIN' | 'PLATFORM_ADMIN' | 'CAFE_OWNER' | 'BRANCH_ADMIN' | 'STAFF' | 'WAITER' | 'KITCHEN_STAFF' | 'CUSTOMER';
}

export default function RoleChip({ role }: RoleChipProps) {
  if (role === 'ADMIN' || role === 'PLATFORM_ADMIN') {
    return (
      <span className="bg-turmeric text-saffron-dark text-[10px] font-bold px-2 py-1 rounded-pill font-mono tracking-wider">
        ADMIN
      </span>
    );
  }

  if (role === 'CAFE_OWNER' || role === 'BRANCH_ADMIN') {
    return (
      <span className="bg-forest-light text-forest-dark text-[10px] font-bold px-2 py-1 rounded-pill font-mono tracking-wider">
        {role === 'BRANCH_ADMIN' ? 'BRANCH ADMIN' : 'CAFE OWNER'}
      </span>
    );
  }

  if (role === 'CUSTOMER') {
    return (
      <span className="bg-paper-dark text-ink text-[10px] font-bold px-2 py-1 rounded-pill font-mono tracking-wider">
        CUSTOMER
      </span>
    );
  }

  if (role === 'KITCHEN_STAFF') {
    return (
      <span className="bg-saffron-light text-saffron-dark text-[10px] font-bold px-2 py-1 rounded-pill font-mono tracking-wider">
        KITCHEN
      </span>
    );
  }

  if (role === 'WAITER') {
    return (
      <span className="bg-forest-light text-forest-dark text-[10px] font-bold px-2 py-1 rounded-pill font-mono tracking-wider">
        WAITER
      </span>
    );
  }

  return (
    <span className="bg-forest-light text-forest-dark text-[10px] font-bold px-2 py-1 rounded-pill font-mono tracking-wider">
      STAFF
    </span>
  );
}

