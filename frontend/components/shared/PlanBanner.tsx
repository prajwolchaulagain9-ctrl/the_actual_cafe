import { AlertTriangle, Clock } from 'lucide-react';

type PlanBannerProps = {
  daysRemaining?: number | null;
  tier?: string | null;
  expiresAt?: string | null;
};

function tierLabel(tier?: string | null): string {
  if (!tier) return 'Trial';
  return tier.charAt(0).toUpperCase() + tier.slice(1);
}

function bannerClasses(daysRemaining?: number | null): string {
  if (daysRemaining === null || daysRemaining === undefined) return 'border-saffron/20 bg-saffron/5 text-saffron-dark';
  if (daysRemaining <= 0) return 'border-crimson/25 bg-crimson-light text-crimson';
  if (daysRemaining <= 3) return 'border-turmeric/30 bg-turmeric-light text-turmeric';
  if (daysRemaining <= 7) return 'border-saffron/30 bg-saffron/10 text-saffron-dark';
  return 'border-saffron/20 bg-saffron/5 text-saffron-dark';
}

export default function PlanBanner({ daysRemaining, tier, expiresAt }: PlanBannerProps) {
  const isExpired = daysRemaining !== null && daysRemaining !== undefined && daysRemaining <= 0;
  const dateLabel = expiresAt ? new Date(expiresAt).toLocaleDateString() : null;
  const message = isExpired
    ? 'Expired. Contact the platform admin to recharge your plan.'
    : daysRemaining === null || daysRemaining === undefined
      ? 'Plan expiry is not set.'
      : `${daysRemaining} day${daysRemaining === 1 ? '' : 's'} remaining${dateLabel ? `, until ${dateLabel}` : ''}.`;

  return (
    <div className={`mx-4 mt-4 rounded-lg border px-4 py-3 text-sm font-semibold flex items-center gap-3 ${bannerClasses(daysRemaining)}`}>
      {isExpired ? <AlertTriangle size={18} className="shrink-0" /> : <Clock size={18} className="shrink-0" />}
      <div className="min-w-0">
        <span className="uppercase tracking-wide text-xs opacity-80">{tierLabel(tier)} plan</span>
        <p className="leading-snug">{message}</p>
      </div>
    </div>
  );
}