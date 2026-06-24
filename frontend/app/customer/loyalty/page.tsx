'use client';

import { useEffect, useState } from 'react';
import { Gift, Loader2, Ticket, Copy, CheckCircle2, ArrowRight } from 'lucide-react';
import { getMyLoyalty, redeemCoupon, getMyCoupons, type LoyaltySummary, type CustomerCoupon } from '@/lib/services/loyaltyService';
export default function CustomerLoyaltyPage() {
  const [summary, setSummary] = useState<LoyaltySummary | null>(null);
  const [coupons, setCoupons] = useState<CustomerCoupon[]>([]);
  const [points, setPoints] = useState(0);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemResult, setRedeemResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [s, c] = await Promise.all([
        getMyLoyalty().catch(() => null),
        getMyCoupons().catch(() => []),
      ]);
      setSummary(s);
      setCoupons(c);
      if (s) setPoints(s.balance);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const handleRedeem = async () => {
    if (!summary || points < (summary.active_rule?.minimum_points || 1)) return;
    setRedeeming(true);
    setRedeemResult(null);
    setError(null);
    try {
      const result = await redeemCoupon(points);
      setRedeemResult(result.message);
      await load();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(detail || 'Could not redeem points.');
    } finally {
      setRedeeming(false);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-paper font-jakarta flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-ink-soft" />
      </main>
    );
  }

  const rule = summary?.active_rule;
  const minPoints = rule?.minimum_points || 1;
  const redeemRate = Number(rule?.redeem_rate || 1);
  const estimatedDiscount = points >= minPoints ? `Rs ${(points * redeemRate).toLocaleString()}` : '-';

  return (
    <main className="min-h-screen bg-paper font-jakarta pb-20">
      <div className="max-w-3xl mx-auto px-4 pt-8">
        <h1 className="text-2xl font-bold text-ink flex items-center gap-2 mb-1">
          <Gift size={24} className="text-saffron" /> My Rewards
        </h1>
        <p className="text-sm text-ink-soft mb-8">Redeem your loyalty points for discount coupons.</p>

        {/* Points Balance Card */}
        <div className="bg-white rounded-2xl border border-border shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink-soft">Your Points Balance</p>
              <p className="text-4xl font-bold text-ink mt-1">{summary?.balance ?? 0}</p>
            </div>
            <div className="w-16 h-16 bg-saffron-light rounded-full flex items-center justify-center">
              <Gift size={32} className="text-saffron" />
            </div>
          </div>
          {rule && (
            <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div className="bg-paper-dark rounded-lg p-3">
                <p className="text-ink-soft">Earn rate</p>
                <p className="font-bold text-ink">{Number(rule.earn_rate).toFixed(4)} pts per Rs</p>
              </div>
              <div className="bg-paper-dark rounded-lg p-3">
                <p className="text-ink-soft">Redeem rate</p>
                <p className="font-bold text-ink">1 pt = Rs {Number(rule.redeem_rate).toFixed(2)}</p>
              </div>
              <div className="bg-paper-dark rounded-lg p-3">
                <p className="text-ink-soft">Min points to redeem</p>
                <p className="font-bold text-ink">{rule.minimum_points}</p>
              </div>
              <div className="bg-paper-dark rounded-lg p-3">
                <p className="text-ink-soft">Max discount per order</p>
                <p className="font-bold text-ink">Rs {Number(rule.max_discount_amount).toLocaleString()}</p>
              </div>
            </div>
          )}
        </div>

        {/* Redeem Section */}
        <div className="bg-white rounded-2xl border border-border shadow-sm p-6 mb-6">
          <h2 className="text-lg font-bold text-ink mb-4 flex items-center gap-2">
            <Ticket size={20} className="text-forest" /> Redeem Points for a Coupon
          </h2>
          <p className="text-sm text-ink-soft mb-4">
            Exchange your points for a discount coupon code to use at checkout.
          </p>

          <div className="bg-paper-dark rounded-lg p-4 mb-4">
            <label className="text-sm font-semibold text-ink">Points to redeem</label>
            <div className="mt-2 flex items-center gap-3">
              <input
                type="number"
                min={minPoints}
                max={summary?.balance || 0}
                value={points}
                onChange={(e) => setPoints(Math.min(Number(e.target.value) || 0, summary?.balance || 0))}
                className="h-12 flex-1 rounded-lg border border-border px-4 text-lg font-bold outline-none focus:border-saffron"
              />
              <span className="text-sm text-ink-soft font-medium">available: {summary?.balance ?? 0}</span>
            </div>
          </div>

          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm text-ink-soft">Estimated coupon value</p>
              <p className="text-2xl font-bold text-forest">{estimatedDiscount}</p>
            </div>
            {points < minPoints && (
              <p className="text-xs text-crimson font-medium">Minimum {minPoints} points required</p>
            )}
          </div>

          <button
            onClick={handleRedeem}
            disabled={redeeming || points < minPoints || !summary}
            className="w-full min-h-12 rounded-lg bg-forest text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {redeeming ? (
              <Loader2 size={20} className="animate-spin" />
            ) : (
              <><Ticket size={18} /> Redeem Points</>
            )}
          </button>

          {redeemResult && (
            <div className="mt-4 rounded-lg bg-forest-light border border-forest p-4">
              <p className="text-sm font-semibold text-forest-dark flex items-center gap-2">
                <CheckCircle2 size={18} /> {redeemResult}
              </p>
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-lg bg-crimson-light border border-crimson p-4">
              <p className="text-sm font-semibold text-crimson">{error}</p>
            </div>
          )}
        </div>

        {/* My Coupons */}
        <div className="bg-white rounded-2xl border border-border shadow-sm p-6">
          <h2 className="text-lg font-bold text-ink mb-4 flex items-center gap-2">
            <Ticket size={20} className="text-saffron" /> My Coupons
          </h2>
          {coupons.length === 0 ? (
            <p className="text-sm text-ink-soft">No coupons yet. Redeem your points above.</p>
          ) : (
            <div className="grid gap-3">
              {coupons.map((coupon) => (
                <div key={coupon.id} className="flex items-center justify-between bg-paper-dark rounded-lg p-4 border border-border">
                  <div>
                    <p className="font-mono font-bold text-ink text-lg">{coupon.code}</p>
                    <p className="text-sm text-ink-soft">
                      Rs {Number(coupon.value).toLocaleString()} off &middot; Expires {new Date(coupon.valid_to).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => copyCode(coupon.code)}
                    className="min-h-11 min-w-11 rounded-lg bg-ink text-white flex items-center justify-center"
                    title="Copy code"
                  >
                    {copiedCode === coupon.code ? <CheckCircle2 size={18} /> : <Copy size={18} />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 text-center">
          <a href="/customer/menu" className="text-sm text-saffron font-semibold inline-flex items-center gap-1 hover:underline">
            Browse menu <ArrowRight size={14} />
          </a>
        </div>
      </div>
    </main>
  );
}
