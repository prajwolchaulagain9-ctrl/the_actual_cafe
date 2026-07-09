'use client';

import { useEffect, useState } from 'react';
import { Gift, Loader2, Save, X } from 'lucide-react';
import { getLoyaltyRule, updateLoyaltyRule, type LoyaltyRule } from '@/lib/services/loyaltyService';
import LoadError from '@/components/shared/LoadError';

export default function AdminLoyaltyPage() {
  const [rule, setRule] = useState<LoyaltyRule | null>(null);
  const [, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const loadRule = () => {
    getLoyaltyRule().then((data) => { setRule(data); setLoadError(null); setLoading(false); }).catch(() => { setLoadError('Could not load loyalty rules.'); setLoading(false); });
  };

  useEffect(() => {
    loadRule();
  }, []);

  const setField = (key: keyof LoyaltyRule, value: string | number | boolean | null) => {
    if (!rule) return;
    setRule({ ...rule, [key]: value });
  };

  const save = async () => {
    if (!rule) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      setRule(await updateLoyaltyRule({
        name: rule.name,
        earn_rate: rule.earn_rate,
        redeem_rate: rule.redeem_rate,
        minimum_points: rule.minimum_points,
        max_discount_amount: rule.max_discount_amount,
        max_discount_percent: rule.max_discount_percent,
        points_expire_days: rule.points_expire_days,
        is_active: rule.is_active,
      }));
      setSaveSuccess(true);
    } catch {
      setSaveError('Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!rule) {
    if (loadError) {
      return (
        <div className="p-6 md:p-10 max-w-4xl mx-auto">
          <LoadError message={loadError} onRetry={loadRule} />
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center py-20 text-ink-soft">
        <Loader2 size={24} className="animate-spin text-forest mr-2" /> Loading loyalty rule...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto w-full pb-20 font-jakarta">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink font-fraunces flex items-center gap-2">
          <Gift size={22} className="text-forest" /> Loyalty
        </h1>
        <p className="text-sm text-ink-soft mt-1">Configure platform-funded rewards and redemption caps.</p>
      </div>
      <div className="bg-paper border border-border rounded-2xl p-5 shadow-card grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="text-sm font-semibold text-ink md:col-span-2">
          Rule name
          <input
            value={rule.name}
            onChange={(e) => setField('name', e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-forest focus:ring-2 focus:ring-forest/20 text-sm"
          />
        </label>
        {[
          ['earn_rate', 'Earn rate', 'Points per rupee spent'],
          ['redeem_rate', 'Redeem rate', 'NPR discount per point'],
          ['minimum_points', 'Minimum points', 'Minimum balance to redeem'],
          ['max_discount_amount', 'Max discount amount', 'Absolute NPR cap per order'],
          ['max_discount_percent', 'Max discount percent', 'Percent cap per order'],
          ['points_expire_days', 'Expiry days', 'Leave blank for no expiry'],
        ].map(([key, label, help]) => {
          const field = key as keyof LoyaltyRule;
          return (
            <label key={key} className="text-sm font-semibold text-ink">
              {label}
              <input
                type="number"
                value={(rule[field] as string | number | null) ?? ''}
                onChange={(e) => setField(field, e.target.value === '' ? null : Number(e.target.value))}
                className="mt-1 h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-forest focus:ring-2 focus:ring-forest/20 text-sm"
              />
              <span className="mt-1 block text-xs font-normal text-ink-soft">{help}</span>
            </label>
          );
        })}
        <label className="md:col-span-2 flex items-center gap-3 text-sm font-semibold text-ink cursor-pointer">
          <input type="checkbox" checked={rule.is_active} onChange={(e) => setField('is_active', e.target.checked)} className="w-4 h-4 accent-forest" />
          Loyalty rule is active
        </label>
        <button
          onClick={save}
          disabled={saving}
          className="md:col-span-2 h-11 rounded-xl bg-forest text-white font-semibold flex items-center justify-center gap-2 hover:bg-forest/90 transition-colors disabled:opacity-60"
        >
          {saving ? <Loader2 size={18} className="animate-spin" /> : <><Save size={17} /> Save loyalty rule</>}
        </button>
        {saveError && (
          <p className="md:col-span-2 text-sm text-crimson flex items-center gap-1.5"><X size={14} />{saveError}</p>
        )}
        {saveSuccess && !saveError && (
          <p className="md:col-span-2 text-sm text-forest font-semibold">Saved successfully.</p>
        )}
      </div>
    </div>
  );
}
