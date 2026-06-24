export type BadgeStatus = 'available' | 'occupied' | 'reserved' | 'cleaning' | 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'billed' | 'completed' | 'paid' | 'unpaid' | 'cancelled';

interface StatusBadgeProps {
  status: BadgeStatus;
  size?: 'sm' | 'md';
}

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const isSm = size === 'sm';
  
  const getStyles = () => {
    switch (status) {
      case 'available':
      case 'paid':
        return 'bg-forest-light text-forest-dark';
      case 'occupied':
      case 'confirmed':
        return 'bg-saffron-light text-saffron-dark';
      case 'reserved':
      case 'pending':
        return 'bg-turmeric-light text-ink-soft';
      case 'cleaning':
      case 'served':
      case 'billed':
      case 'completed':
        return 'bg-forest-light text-forest-dark';
      case 'unpaid':
      case 'cancelled':
        return 'bg-crimson-light text-crimson';
      case 'preparing':
        return 'bg-saffron-light text-saffron-dark';
      case 'ready':
        return 'bg-forest-light text-forest-dark';
      default:
        return 'bg-paper-dark text-ink-soft';
    }
  };

  return (
    <div className={`inline-flex items-center rounded-pill font-medium capitalize ${isSm ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'} ${getStyles()}`}>
      {status === 'preparing' && (
        <span className="mr-1.5 flex h-2 w-2 relative">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-saffron opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-saffron"></span>
        </span>
      )}
      {status === 'ready' && (
        <span className="mr-1.5 flex h-2 w-2 animate-bounce rounded-full bg-forest"></span>
      )}
      {status}
    </div>
  );
}
