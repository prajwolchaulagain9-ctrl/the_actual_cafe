interface EmptyStateProps {
  icon: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function EmptyState({ icon, title, subtitle, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center min-h-[300px]">
      <div className="text-6xl mb-6 select-none bg-paper-dark w-24 h-24 flex items-center justify-center rounded-full shadow-inner">
        {icon}
      </div>
      <h3 className="font-fraunces text-xl text-ink mb-2">{title}</h3>
      {subtitle && <p className="text-sm text-ink-soft mb-8 max-w-[250px]">{subtitle}</p>}
      
      {actionLabel && onAction && (
        <button 
          onClick={onAction}
          className="bg-saffron text-white px-6 py-3 rounded-pill font-semibold text-sm active:bg-saffron-dark shadow-card transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
