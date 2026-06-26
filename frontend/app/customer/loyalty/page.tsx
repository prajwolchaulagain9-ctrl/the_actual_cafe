'use client';

import { useEffect, useState } from 'react';
import {
  Gift, Loader2, Ticket, Copy, CheckCircle2, ArrowRight,
  Plus, Minus, Star, TrendingUp, Tag,
} from 'lucide-react';
import {
  getMyLoyalty, redeemCoupon, getMyCoupons,
  type LoyaltySummary, type CustomerCoupon,
} from '@/lib/services/loyaltyService';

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
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={28} className="animate-spin text-saffron" />
          <p className="text-sm text-ink-soft">Loading your rewards…</p>
        </div>
      </main>
    );
  }

  const rule = summary?.active_rule;
  const minPoints = rule?.minimum_points || 1;
  const redeemRate = Number(rule?.redeem_rate || 1);
  const estimatedDiscount = points >= minPoints ? `Rs ${(points * redeemRate).toLocaleString()}` : '-';

  return (
    <main className="min-h-screen bg-paper font-jakarta pb-24">

      {/* ── Page Header ── */}
      <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-white">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-saffron-light flex items-center justify-center flex-shrink-0">
              <Gift size={20} className="text-saffron" />
            </div>
            <div>
              <h1 className="font-fraunces text-2xl md:text-3xl font-bold text-ink leading-tight">
                Your Rewards
              </h1>
              <p className="text-ink-soft text-sm mt-0.5">Earn points with every purchase</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 md:px-8 pt-6 space-y-5">

        {/* ── Points Hero Card ── */}
        <div
          className="rounded-2xl overflow-hidden shadow-card"
          style={{ background: 'linear-gradient(135deg, #92400E 0%, #B45309 60%, #D97706 100%)' }}
        >
          {/* Top: balance */}
          <div className="px-6 pt-7 pb-5">
            <p className="text-white/70 text-sm font-semibold font-jakarta tracking-wide uppercase mb-1">
              Points Balance
            </p>
            <div className="flex items-end gap-3">
              <span className="font-fraunces text-6xl font-bold text-white leading-none">
                {(summary?.balance ?? 0).toLocaleString()}
              </span>
              <span className="text-white/80 text-lg font-jakarta mb-1.5">pts</span>
            </div>
            {rule && (
              <p className="text-white/60 text-xs mt-2 font-jakarta">
                Min {rule.minimum_points} pts to redeem · Max discount Rs {Number(rule.max_discount_amount).toLocaleString()}
              </p>
            )}
          </div>

          {/* Bottom: earn / redeem rates */}
          {rule && (
            <div className="grid grid-cols-2 divide-x divide-white/10 border-t border-white/10">
              <div className="px-5 py-3 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                  <TrendingUp size={14} className="text-white" />
                </div>
                <div>
                  <p className="text-white/60 text-[10px] font-semibold uppercase tracking-wide">Earn rate</p>
                  <p className="text-white text-xs font-bold mt-0.5">{Number(rule.earn_rate).toFixed(4)} pts/Rs</p>
                </div>
              </div>
              <div className="px-5 py-3 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                  <Tag size={14} className="text-white" />
                </div>
                <div>
                  <p className="text-white/60 text-[10px] font-semibold uppercase tracking-wide">Redeem rate</p>
                  <p className="text-white text-xs font-bold mt-0.5">1 pt = Rs {Number(rule.redeem_rate).toFixed(2)}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Redeem Section ── */}
        <div className="bg-white rounded-2xl border border-border shadow-card overflow-hidden">
          {/* Section header */}
          <div className="p-5 border-b border-border flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-forest-light flex items-center justify-center flex-shrink-0">
              <Ticket size={16} className="text-forest" />
            </div>
            <div>
              <p className="font-semibold text-ink text-sm">Redeem for a Coupon</p>
              <p className="text-xs text-ink-soft">Exchange points for a discount code at checkout</p>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* Points input */}
            <div>
              <label className="block text-sm font-semibold text-ink mb-1">Points to redeem</label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={minPoints}
                  max={summary?.balance || 0}
                  value={points}
                  onChange={(e) => setPoints(Math.min(Number(e.target.value) || 0, summary?.balance || 0))}
                  className="h-11 px-3 rounded-xl border border-border focus:border-saffron outline-none bg-white text-ink text-sm w-full font-semibold"
                />
                <button
                  type="button"
                  onClick={() => setPoints(summary?.balance || 0)}
                  className="text-saffron hover:bg-saffron-light rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap border border-border"
                >
                  Use all
                </button>
              </div>
              <p className="text-xs text-ink-soft mt-1.5">
                Available: <span className="font-semibold text-ink">{summary?.balance ?? 0} pts</span>
                {points < minPoints && (
                  <span className="text-crimson font-semibold"> · Min {minPoints} pts required</span>
                )}
              </p>
            </div>

            {/* Estimated value */}
            <div className="flex items-center justify-between bg-forest-light rounded-xl px-4 py-3 border border-forest/20">
              <div>
                <p className="text-xs text-forest/70 font-semibold uppercase tracking-wide">Estimated coupon value</p>
                <p className="font-fraunces text-2xl font-bold text-forest mt-0.5">{estimatedDiscount}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-forest/10 flex items-center justify-center">
                <Star size={18} className="text-forest" />
              </div>
            </div>

            {/* Redeem button */}
            <button
              onClick={handleRedeem}
              disabled={redeeming || points < minPoints || !summary}
              className="w-full h-11 rounded-xl bg-forest hover:bg-forest/90 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {redeeming ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <><Ticket size={16} /> Redeem Points</>
              )}
            </button>

            {/* Feedback banners */}
            {redeemResult && (
              <div className="rounded-xl bg-forest-light border border-forest/30 px-4 py-3 flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-forest mt-0.5 flex-shrink-0" />
                <p className="text-sm font-semibold text-forest">{redeemResult}</p>
              </div>
            )}
            {error && (
              <div className="rounded-xl bg-crimson-light border border-crimson/30 px-4 py-3">
                <p className="text-sm font-semibold text-crimson">{error}</p>
              </div>
            )}
          </div>
        </div>

        {/* ── My Coupons ── */}
        <div className="bg-white rounded-2xl border border-border shadow-card overflow-hidden">
          {/* Section header */}
          <div className="p-5 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-saffron-light flex items-center justify-center flex-shrink-0">
                <Ticket size={16} className="text-saffron" />
              </div>
              <p className="font-semibold text-ink">My Coupons</p>
            </div>
            {coupons.length > 0 && (
              <span className="rounded-full px-2.5 py-0.5 text-xs font-bold bg-saffron-light text-saffron">
                {coupons.length}
              </span>
            )}
          </div>

          {coupons.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center px-6">
              <div className="bg-paper-dark rounded-full p-4 text-ink-soft/60 mb-2">
                <Ticket size={28} />
              </div>
              <p className="font-semibold text-ink text-sm">No coupons yet</p>
              <p className="text-xs text-ink-soft max-w-xs">Redeem your points above to generate a discount coupon code.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {coupons.map((coupon) => (
                <div key={coupon.id} className="flex items-center gap-4 px-5 py-4 hover:bg-paper transition-colors">
                  {/* Icon */}
                  <div className="w-9 h-9 rounded-xl bg-turmeric-light flex items-center justify-center flex-shrink-0">
                    <Minus size={16} className="text-turmeric" />
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <p className="font-mono font-bold text-ink text-base tracking-widest truncate">
                      {coupon.code}
                    </p>
                    <p className="text-xs text-ink-soft mt-0.5">
                      <span className="text-forest font-semibold">Rs {Number(coupon.value).toLocaleString()} off</span>
                      {' · '}Expires {new Date(coupon.valid_to).toLocaleDateString()}
                    </p>
                  </div>

                  {/* Copy button */}
                  <button
                    onClick={() => copyCode(coupon.code)}
                    title="Copy code"
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors flex-shrink-0 ${
                      copiedCode === coupon.code
                        ? 'bg-forest-light text-forest'
                        : 'bg-paper-dark text-ink-soft hover:bg-saffron-light hover:text-saffron'
                    }`}
                  >
                    {copiedCode === coupon.code ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Browse menu CTA ── */}
        <div className="text-center pt-2 pb-2">
          <a
            href="/customer/menu"
            className="inline-flex items-center gap-1.5 text-sm text-saffron font-semibold hover:underline"
          >
            Browse menu to earn more points
            <ArrowRight size={14} />
          </a>
        </div>

      </div>
    </main>
  );
}
