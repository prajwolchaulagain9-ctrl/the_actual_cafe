'use client';

import { useEffect, useState } from 'react';
import { Gift, Loader2, Save } from 'lucide-react';
import { getLoyaltyRule, updateLoyaltyRule, type LoyaltyRule } from '@/lib/services/loyaltyService';

export default function AdminLoyaltyPage() {
  const [rule, setRule] = useState<LoyaltyRule | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getLoyaltyRule().then(setRule).catch(console.error);
  }, []);

  const setField = (key: keyof LoyaltyRule, value: string | number | boolean | null) => {
    if (!rule) return;
    setRule({ ...rule, [key]: value });
  };

  const save = async () => {
    if (!rule) return;
    setSaving(true);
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
    } finally {
      setSaving(false);
    }
  };

  if (!rule) {
    return <div className="p-8 text-ink-soft">Loading loyalty rule...</div>;
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto w-full pb-20">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink flex items-center gap-2"><Gift size={24} /> Loyalty</h1>
        <p className="text-sm text-ink-soft mt-1">Configure platform-funded rewards and redemption caps.</p>
      </div>
      <div className="bg-white border border-border rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="text-sm font-semibold text-ink md:col-span-2">
          Rule name
          <input value={rule.name} onChange={(event) => setField('name', event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-border px-3" />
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
                onChange={(event) => setField(field, event.target.value === '' ? null : Number(event.target.value))}
                className="mt-1 h-11 w-full rounded-lg border border-border px-3"
              />
              <span className="mt-1 block text-xs font-normal text-ink-soft">{help}</span>
            </label>
          );
        })}
        <label className="md:col-span-2 flex items-center gap-3 text-sm font-semibold text-ink">
          <input type="checkbox" checked={rule.is_active} onChange={(event) => setField('is_active', event.target.checked)} />
          Loyalty rule is active
        </label>
        <button onClick={save} disabled={saving} className="md:col-span-2 min-h-11 rounded-lg bg-forest text-white font-semibold flex items-center justify-center gap-2">
          {saving ? <Loader2 size={18} className="animate-spin" /> : <><Save size={17} /> Save loyalty rule</>}
        </button>
      </div>
    </div>
  );
}
