'use client';

import { useEffect, useState } from 'react';
import { Gift, Loader2, Save, X } from 'lucide-react';
import { getLoyaltyRule, updateLoyaltyRule, type LoyaltyRule } from '@/lib/services/loyaltyService';
import FeatureGate from '@/components/shared/FeatureGate';
import LoadError from '@/components/shared/LoadError';

function LoyaltyContent() {
  const [rule, setRule] = useState<LoyaltyRule | null>(null);
  const [, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const loadRule = () => {
    getLoyaltyRule().then((data) => { setRule(data); setLoadError(null); }).catch(() => setLoadError('Could not load loyalty rules.')).finally(() => setLoading(false));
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
        <Loader2 size={24} className="animate-spin text-saffron mr-2" /> Loading loyalty rule...
      </div>
    );
  }

  const FIELDS: [keyof LoyaltyRule, string, string][] = [
    ['earn_rate',           'Earn rate',           'Points per rupee spent'],
    ['redeem_rate',         'Redeem rate',         'NPR discount per point'],
    ['minimum_points',      'Minimum points',      'Minimum balance to redeem'],
    ['max_discount_amount', 'Max discount amount', 'Absolute NPR cap per order'],
    ['max_discount_percent','Max discount percent','Percent cap per order'],
    ['points_expire_days',  'Expiry days',         'Leave blank for no expiry'],
  ];

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto w-full pb-20 font-jakarta">
      {/* Header */}
      <div className="flex items-center gap-3 mb-7">
        <div className="w-10 h-10 rounded-xl bg-saffron/10 flex items-center justify-center">
          <Gift size={19} className="text-saffron" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Loyalty Program</h1>
          <p className="text-sm text-ink-soft mt-0.5">Configure points earn / redeem rules for your customers.</p>
        </div>
      </div>

      <div className="bg-paper border border-border rounded-2xl shadow-card overflow-hidden">
        {/* Form header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <span className="font-semibold text-ink text-sm">Rule Configuration</span>
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <span className="text-sm text-ink-soft">Active</span>
            <button
              type="button"
              onClick={() => setField('is_active', !rule.is_active)}
              className={`w-10 h-6 rounded-full p-0.5 transition-colors ${rule.is_active ? 'bg-forest' : 'bg-border-strong'}`}
            >
              <span className={`block w-5 h-5 bg-white rounded-full shadow transition-transform ${rule.is_active ? 'translate-x-4' : 'translate-x-0'}`} />
            </button>
          </label>
        </div>

        <div className="p-6">
          {/* Rule name */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">Rule name</label>
            <input
              value={rule.name}
              onChange={(e) => setField('name', e.target.value)}
              className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/20 text-sm bg-paper text-ink transition-colors"
            />
          </div>

          {/* Numeric fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {FIELDS.map(([key, label, help]) => (
              <div key={key}>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">{label}</label>
                <input
                  type="number"
                  value={(rule[key] as string | number | null) ?? ''}
                  onChange={(e) => setField(key, e.target.value === '' ? null : Number(e.target.value))}
                  className="h-11 w-full rounded-xl border border-border px-3 outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/20 text-sm bg-paper text-ink transition-colors"
                />
                <p className="text-xs text-ink-soft mt-1">{help}</p>
              </div>
            ))}
          </div>

          {/* Save */}
          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={save}
              disabled={saving}
              className="h-11 px-6 rounded-xl bg-saffron text-white font-semibold flex items-center gap-2 hover:bg-saffron-dark transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            {saveError && (
              <p className="text-sm text-crimson flex items-center gap-1.5"><X size={14} />{saveError}</p>
            )}
            {saveSuccess && !saveError && (
              <p className="text-sm text-forest font-semibold">Saved successfully.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OwnerLoyaltyPage() {
  return (
    <FeatureGate feature="loyalty">
      <LoyaltyContent />
    </FeatureGate>
  );
}
