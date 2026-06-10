interface RoleChipProps {
  role: 'ADMIN' | 'STAFF';
}

export default function RoleChip({ role }: RoleChipProps) {
  if (role === 'ADMIN') {
    return (
      <span className="bg-turmeric text-saffron-dark text-[10px] font-bold px-2 py-1 rounded-pill font-mono tracking-wider">
        ADMIN
      </span>
    );
  }

  return (
    <span className="bg-forest-light text-forest-dark text-[10px] font-bold px-2 py-1 rounded-pill font-mono tracking-wider">
      STAFF
    </span>
  );
}
