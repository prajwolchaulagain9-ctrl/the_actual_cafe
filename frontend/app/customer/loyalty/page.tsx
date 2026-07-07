'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown, ChevronUp, Gift, Loader2, Ticket, Copy, CheckCircle2, Star, Tag, TrendingUp,
} from 'lucide-react';
import {
  getMyLoyalty, redeemCoupon, getMyCoupons,
  type LoyaltySummary, type CustomerCoupon, type LoyaltyLedger,
} from '@/lib/services/loyaltyService';
import { useCustomerPortal } from '@/components/customer/CustomerPortalProvider';

export default function CustomerLoyaltyPage() {
  const { summary: portalSummary, refreshSummary, customerFeatures, themeStyle } = useCustomerPortal();
  const [summary, setSummary] = useState<LoyaltySummary | null>(null);
  const [ledger, setLedger] = useState<LoyaltyLedger[]>([]);
  const [coupons, setCoupons] = useState<CustomerCoupon[]>([]);
  const [points, setPoints] = useState(0);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemResult, setRedeemResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const cafeId = portalSummary?.cafe?.id ?? null;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, c] = await Promise.all([
        getMyLoyalty().catch(() => null),
        getMyCoupons(cafeId).catch(() => []),
      ]);
      setSummary(s);
      setCoupons(c);
      if (s) {
        setPoints(s.balance);
        setLedger(s.ledger ?? []);
      }
      void refreshSummary();
    } finally {
      setLoading(false);
    }
  }, [refreshSummary, cafeId]);

  useEffect(() => { void load(); }, [load]);

  const handleRedeem = async () => {
    if (!summary || points < (summary.active_rule?.minimum_points || 1)) return;
    setRedeeming(true);
    setRedeemResult(null);
    setError(null);
    try {
      const result = await redeemCoupon(points);
      setRedeemResult(result.message);
      await load();
      await refreshSummary();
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
      <main className="min-h-screen bg-paper flex items-center justify-center">
        <Loader2 size={26} className="animate-spin text-saffron" />
      </main>
    );
  }

  const rule = summary?.active_rule;
  const minPoints = rule?.minimum_points || 1;
  const redeemRate = Number(rule?.redeem_rate || 1);
  const canRedeem = points >= minPoints && !!summary;
  const estimatedDiscount = canRedeem ? (points * redeemRate).toLocaleString() : null;


  if (!customerFeatures.loyalty) {
    return (
      <main className="min-h-screen bg-paper flex items-center justify-center p-6">
        <div className="max-w-sm rounded-3xl border border-border bg-white p-6 text-center shadow-card">
          <h1 className="font-fraunces text-2xl font-bold text-ink">Rewards unavailable</h1>
          <p className="mt-2 text-sm text-ink-soft">This cafe does not currently offer loyalty rewards.</p>
        </div>
      </main>
    );
  }
  return (
    <main className="min-h-screen font-jakarta" style={themeStyle}>
      <header className="sticky top-0 z-30 border-b backdrop-blur-md" style={{ backgroundColor: 'var(--customer-surface)', borderBottomColor: 'var(--customer-border)' }}>
        <div className="max-w-lg mx-auto h-14 px-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--customer-primary-soft)', color: 'var(--customer-primary)' }}>
            <Gift size={16} />
          </div>
          <h1 className="font-fraunces text-lg font-bold" style={{ color: 'var(--customer-text)' }}>Rewards</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-5 space-y-4">
        <section className="rounded-[1.75rem] p-5 text-white shadow-xl" style={{ background: 'linear-gradient(135deg, var(--customer-primary) 0%, color-mix(in srgb, var(--customer-primary) 78%, black 22%) 60%, var(--customer-accent) 100%)', color: 'var(--customer-on-primary)' }}>
          <p className="text-white/70 text-xs font-semibold uppercase tracking-wide">Points Balance</p>
          <div className="flex items-end gap-2 mt-1">
            <span className="font-fraunces text-5xl font-bold leading-none">{(summary?.balance ?? 0).toLocaleString()}</span>
            <span className="text-white/70 text-base mb-1">pts</span>
          </div>
          {rule && <p className="text-white/60 text-xs mt-2">Min {rule.minimum_points} pts to redeem</p>}
          {rule && (
            <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/15">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <TrendingUp size={13} className="text-white" />
                </div>
                <div>
                  <p className="text-white/60 text-[10px] font-semibold uppercase tracking-wide">Earn</p>
                  <p className="text-white text-xs font-bold">{Number(rule.earn_rate).toFixed(4)} pts/Rs</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Tag size={13} className="text-white" />
                </div>
                <div>
                  <p className="text-white/60 text-[10px] font-semibold uppercase tracking-wide">Redeem</p>
                  <p className="text-white text-xs font-bold">1 pt = Rs {Number(rule.redeem_rate).toFixed(2)}</p>
                </div>
              </div>
            </div>
          )}
        </section>

        {rule && (
          <section className="rounded-[1.5rem] border overflow-hidden shadow-sm" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
            <div className="p-4 border-b border-border">
              <h2 className="font-bold text-base text-ink">Redeem Points</h2>
              <p className="text-ink-soft text-sm mt-0.5">Get a discount code to use at checkout</p>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wide mb-1.5" htmlFor="points-input">Points to redeem</label>
                <div className="flex items-center gap-2">
                  <input
                    id="points-input"
                    type="number"
                    inputMode="numeric"
                    min={minPoints}
                    max={summary?.balance || 0}
                    value={points}
                    onChange={(e) => setPoints(Math.min(Number(e.target.value) || 0, summary?.balance || 0))}
                    className="h-11 flex-1 px-3 rounded-xl border outline-none text-sm font-semibold"
                    style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)', color: 'var(--customer-text)' }}
                  />
                  <button
                    type="button"
                    onClick={() => setPoints(summary?.balance || 0)}
                    className="h-11 px-3 rounded-xl border text-xs font-bold hover:opacity-90 transition-colors whitespace-nowrap"
                    style={{ backgroundColor: 'var(--customer-primary-soft)', borderColor: 'var(--customer-border)', color: 'var(--customer-primary)' }}
                  >
                    Max
                  </button>
                </div>
                {points < minPoints && points > 0 && <p className="text-xs text-crimson mt-1.5">Min {minPoints} pts required</p>}
              </div>

              {estimatedDiscount && (
                <div className="flex items-center justify-between bg-forest-light rounded-xl px-4 py-3">
                  <div>
                    <p className="text-xs text-forest/70 font-semibold uppercase tracking-wide">Coupon value</p>
                    <p className="font-fraunces text-2xl font-bold text-forest mt-0.5">Rs {estimatedDiscount}</p>
                  </div>
                  <Star size={20} className="text-forest" />
                </div>
              )}

              <button
                onClick={handleRedeem}
                disabled={redeeming || !canRedeem}
                className="w-full h-11 rounded-xl bg-saffron hover:bg-saffron-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {redeeming ? <Loader2 size={18} className="animate-spin" /> : <><Ticket size={16} /> Redeem</>}
              </button>

              {redeemResult && (
                <div className="rounded-xl bg-forest-light border border-forest/30 px-4 py-3 flex items-start gap-2">
                  <CheckCircle2 size={16} className="text-forest mt-0.5 shrink-0" />
                  <p className="text-sm font-semibold text-forest">{redeemResult}</p>
                </div>
              )}
              {error && (
                <div className="rounded-xl bg-crimson-light border border-crimson/30 px-4 py-3">
                  <p className="text-sm font-semibold text-crimson">{error}</p>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="bg-paper border border-border rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h2 className="font-bold text-base text-ink">My Coupons</h2>
            {coupons.length > 0 && <span className="bg-saffron-light text-saffron text-xs font-bold px-2.5 py-0.5 rounded-full">{coupons.length}</span>}
          </div>

          {coupons.length === 0 ? (
            <div className="py-12 flex flex-col items-center gap-3 text-center px-6">
              <div className="w-12 h-12 bg-paper-dark rounded-2xl flex items-center justify-center">
                <Ticket size={22} className="text-ink-soft" />
              </div>
              <p className="font-semibold text-sm text-ink">No coupons yet</p>
              <p className="text-xs text-ink-soft max-w-xs">Redeem your points above to get a discount code.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {coupons.map((coupon) => (
                <div key={coupon.id} className="flex items-center gap-3 px-4 py-3.5">
                  <div className="flex-1 min-w-0">
                    <p className="font-mono font-bold text-ink text-base tracking-widest truncate">{coupon.code}</p>
                    <p className="text-xs text-ink-soft mt-0.5">
                      <span className="text-forest font-semibold">Rs {Number(coupon.value).toLocaleString()} off</span>{' '}
                      · Expires {new Date(coupon.valid_to).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => copyCode(coupon.code)}
                    aria-label="Copy coupon code"
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                      copiedCode === coupon.code ? 'bg-forest-light text-forest' : 'bg-paper-dark text-ink-soft hover:bg-saffron-light hover:text-saffron'
                    }`}
                  >
                    {copiedCode === coupon.code ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {ledger.length > 0 && (
          <section className="rounded-[1.5rem] border overflow-hidden shadow-sm" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
            <button onClick={() => setShowHistory((v) => !v)} className="w-full p-4 flex items-center justify-between">
              <h2 className="font-bold text-base text-ink">Points History</h2>
              {showHistory ? <ChevronUp size={18} className="text-ink-soft" /> : <ChevronDown size={18} className="text-ink-soft" />}
            </button>
            {showHistory && (
              <div className="divide-y divide-border border-t border-border">
                {ledger.slice(0, 20).map((entry) => {
                  const isEarn = entry.type === 'earn' || (entry.type === 'adjustment' && entry.points > 0);
                  const isDeduct = entry.type === 'redeem' || entry.type === 'expire' || (entry.type === 'adjustment' && entry.points < 0);
                  return (
                    <div key={entry.id} className="flex items-center justify-between px-4 py-3 gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">
                          {entry.description || (entry.type === 'earn' ? 'Points earned' : entry.type === 'redeem' ? 'Points redeemed' : entry.type === 'expire' ? 'Points expired' : 'Adjustment')}
                        </p>
                        <p className="text-xs text-ink-soft mt-0.5">
                          {new Date(entry.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                      </div>
                      <span className={`text-sm font-bold shrink-0 ${isEarn ? 'text-forest' : isDeduct ? 'text-crimson' : 'text-ink-soft'}`}>
                        {isEarn ? '+' : isDeduct ? '−' : ''}{Math.abs(entry.points)} pts
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}