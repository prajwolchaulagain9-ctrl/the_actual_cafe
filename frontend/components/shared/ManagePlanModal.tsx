'use client';

import { useState } from 'react';
import { Loader2, WalletCards, X, Zap } from 'lucide-react';
import { rechargeCafe, type CafeListItem } from '@/lib/services/cafeService';

type ErrorShape = { response?: { data?: { error?: { message?: string }; detail?: { message?: string } } } };

const TIERS = [
  {
    key: 'trial',
    label: 'Trial',
    description: '14-day growth access',
    idle: 'border-turmeric/40 bg-turmeric-light text-turmeric',
    active: 'border-turmeric bg-turmeric text-white',
    dot: 'bg-turmeric',
  },
  {
    key: 'starter',
    label: 'Starter',
    description: 'Menu, QR & basic analytics',
    idle: 'border-blue-200 bg-blue-50 text-blue-700',
    active: 'border-blue-600 bg-blue-600 text-white',
    dot: 'bg-blue-500',
  },
  {
    key: 'growth',
    label: 'Growth',
    description: 'Orders, kitchen, staff & more',
    idle: 'border-forest/40 bg-forest/5 text-forest',
    active: 'border-forest bg-forest text-white',
    dot: 'bg-forest',
  },
  {
    key: 'business',
    label: 'Business',
    description: 'Inventory, loyalty & full suite',
    idle: 'border-saffron/40 bg-saffron/5 text-saffron',
    active: 'border-saffron bg-saffron text-white',
    dot: 'bg-saffron',
  },
] as const;

const DAY_PRESETS = [30, 60, 90];

interface Props {
  cafe: CafeListItem;
  onClose: () => void;
  onSaved: (updated: CafeListItem) => void;
}

export default function ManagePlanModal({ cafe, onClose, onSaved }: Props) {
  const [selectedTier, setSelectedTier] = useState(cafe.plan_tier || 'trial');
  const [customDays, setCustomDays] = useState('');
  const [activePreset, setActivePreset] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = activePreset ?? (customDays.trim() ? Number(customDays) : 0);
  const tierChanged = selectedTier !== (cafe.plan_tier || 'trial');
  const hasAction = tierChanged || days > 0;

  const handlePreset = (d: number) => {
    setActivePreset(activePreset === d ? null : d);
    setCustomDays('');
  };

  const handleCustom = (v: string) => {
    setCustomDays(v);
    setActivePreset(null);
  };

  const handleSave = async () => {
    if (!hasAction) return;
    if (days < 0 || days > 3650) { setError('Days must be between 0 and 3650.'); return; }
    setLoading(true);
    setError(null);
    try {
      const updated = await rechargeCafe(cafe.id, {
        days,
        tier: selectedTier,
      });
      onSaved(updated);
    } catch (err) {
      const typed = err as ErrorShape;
      setError(
        typed.response?.data?.error?.message ||
        typed.response?.data?.detail?.message ||
        'Failed to update plan.',
      );
    } finally {
      setLoading(false);
    }
  };

  // Preview expiry for recharge
  const previewExpiry = days > 0
    ? (() => {
        const base = cafe.plan_expires_at && (cafe.days_remaining ?? 0) > 0
          ? new Date(cafe.plan_expires_at)
          : new Date();
        base.setDate(base.getDate() + days);
        return base.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      })()
    : null;

  const currentTierMeta = TIERS.find((t) => t.key === cafe.plan_tier) ?? TIERS[0];

  return (
    <div className="fixed inset-0 z-50 bg-overlay flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-paper rounded-t-2xl sm:rounded-2xl border border-border shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-saffron/10 flex items-center justify-center">
              <WalletCards size={17} className="text-saffron" />
            </div>
            <div>
              <h2 className="font-fraunces text-lg font-bold text-ink leading-tight">Manage Plan</h2>
              <p className="text-xs text-ink-soft mt-0.5">{cafe.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-paper-dark text-ink-soft hover:text-ink transition-colors"
          >
            <X size={17} />
          </button>
        </div>

        <div className="p-5 space-y-6">

          {/* Current plan status */}
          <div className="rounded-xl bg-paper-dark border border-border px-4 py-3 flex items-center gap-3">
            <span className={`w-2 h-2 rounded-full shrink-0 ${currentTierMeta.dot}`} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-ink-soft uppercase tracking-wide">Current Plan</p>
              <p className="text-sm font-bold text-ink capitalize mt-0.5">
                {cafe.plan_tier || 'Trial'}
                {(cafe.days_remaining ?? 0) > 0
                  ? <span className="font-normal text-ink-soft"> · {cafe.days_remaining} days remaining</span>
                  : <span className="font-normal text-crimson"> · Expired</span>
                }
              </p>
            </div>
          </div>

          {/* Tier selector */}
          <div>
            <p className="text-xs font-bold text-ink-soft uppercase tracking-widest mb-3">Plan Tier</p>
            <div className="grid grid-cols-2 gap-2">
              {TIERS.map((tier) => {
                const isSelected = selectedTier === tier.key;
                return (
                  <button
                    key={tier.key}
                    onClick={() => setSelectedTier(tier.key)}
                    className={`rounded-xl border-2 px-4 py-3 text-left transition-all duration-150 ${isSelected ? tier.active : tier.idle} hover:opacity-90`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-bold text-sm">{tier.label}</p>
                      {isSelected && <Zap size={13} className="opacity-80" />}
                    </div>
                    <p className={`text-[11px] leading-tight ${isSelected ? 'opacity-80' : 'opacity-70'}`}>
                      {tier.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add days (optional) */}
          <div>
            <p className="text-xs font-bold text-ink-soft uppercase tracking-widest mb-3">
              Add Days <span className="font-normal normal-case tracking-normal">(optional)</span>
            </p>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {DAY_PRESETS.map((d) => (
                <button
                  key={d}
                  onClick={() => handlePreset(d)}
                  className={`h-10 rounded-xl border text-sm font-semibold transition-colors ${
                    activePreset === d
                      ? 'border-forest bg-forest text-white'
                      : 'border-border text-ink hover:bg-paper-dark'
                  }`}
                >
                  {d} days
                </button>
              ))}
            </div>
            <div className="relative">
              <input
                type="number"
                min={1}
                max={3650}
                placeholder="Custom days (e.g. 120)"
                value={customDays}
                onChange={(e) => handleCustom(e.target.value)}
                className="h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-saffron transition-colors bg-paper"
              />
            </div>

            {/* Preview */}
            {previewExpiry && (
              <p className="mt-2.5 text-xs text-ink-soft">
                <span className="text-forest font-semibold">+{days} days</span>
                {' '}from {(cafe.days_remaining ?? 0) > 0 ? 'current expiry' : 'today'}
                {' '}→ expires <span className="font-semibold text-ink">{previewExpiry}</span>
              </p>
            )}
          </div>

          {error && (
            <p className="text-xs text-crimson bg-crimson-light border border-crimson/20 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-border shrink-0 bg-paper-dark/50 rounded-b-2xl">
          <div className="text-xs text-ink-soft">
            {!hasAction
              ? 'No changes yet'
              : tierChanged && days > 0
              ? `Change to ${selectedTier} · +${days} days`
              : tierChanged
              ? `Change tier to ${selectedTier}`
              : `Add ${days} days (keep ${selectedTier})`
            }
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-border text-sm font-semibold text-ink hover:bg-paper-dark transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!hasAction || loading}
              className="h-10 px-5 rounded-xl bg-saffron text-white text-sm font-semibold flex items-center gap-2 hover:bg-saffron-dark transition-colors disabled:opacity-40"
            >
              {loading
                ? <Loader2 size={14} className="animate-spin" />
                : <WalletCards size={14} />
              }
              {days > 0 && tierChanged
                ? 'Save & Recharge'
                : days > 0
                ? 'Recharge'
                : 'Save Tier'
              }
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
