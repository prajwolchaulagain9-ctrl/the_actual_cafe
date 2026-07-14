'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Gift, Loader2, Ticket, Copy, CheckCircle2 } from 'lucide-react';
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
      if (s) setLedger(s.ledger ?? []);
      void refreshSummary();
    } finally {
      setLoading(false);
    }
  }, [refreshSummary, cafeId]);

  useEffect(() => { void load(); }, [load]);

  const handleRedeem = async () => {
    if (!summary || !canRedeem) return;
    setRedeeming(true);
    setRedeemResult(null);
    setError(null);
    try {
      const result = await redeemCoupon(summary.balance);
      setRedeemResult(result.message);
      await load();
      await refreshSummary();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(detail || 'Could not redeem points. Try again.');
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

  const rule = summary?.active_rule;
  const balance = summary?.balance ?? 0;
  const minPoints = rule?.minimum_points ?? 1;
  const redeemRate = Number(rule?.redeem_rate ?? 1);
  const canRedeem = balance >= minPoints && !!summary;
  const discountValue = Math.floor(balance * redeemRate);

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

        {/* Points balance card */}
        <section className="rounded-[1.75rem] p-5 text-white shadow-xl" style={{ background: 'linear-gradient(135deg, var(--customer-primary) 0%, color-mix(in srgb, var(--customer-primary) 78%, black 22%) 60%, var(--customer-accent) 100%)' }}>
          <p className="text-white/70 text-xs font-semibold uppercase tracking-wide">Your Points</p>
          <div className="flex items-end gap-2 mt-1">
            <span className="font-fraunces text-5xl font-bold leading-none">{balance.toLocaleString()}</span>
            <span className="text-white/70 text-base mb-1">pts</span>
          </div>
          {rule && canRedeem && (
            <p className="text-white/80 text-sm mt-2">
              Worth <span className="font-bold text-white">Rs {discountValue.toLocaleString()}</span> off your next order
            </p>
          )}
          {rule && !canRedeem && balance > 0 && (
            <p className="text-white/60 text-xs mt-2">
              {minPoints - balance} more point{minPoints - balance !== 1 ? 's' : ''} needed to redeem
            </p>
          )}
          {rule && balance === 0 && (
            <p className="text-white/60 text-xs mt-2">Place an order to start earning points</p>
          )}
        </section>

        {/* Redeem — single tap, no number input */}
        {rule && canRedeem && (
          <section className="rounded-2xl border overflow-hidden" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
            <div className="p-4">
              <h2 className="font-bold text-base text-ink">Redeem Points</h2>
              <p className="text-ink-soft text-sm mt-0.5 mb-4">
                Use all <span className="font-semibold text-ink">{balance.toLocaleString()} pts</span> to get a{' '}
                <span className="font-semibold text-forest">Rs {discountValue.toLocaleString()} coupon</span>
              </p>
              <button
                onClick={handleRedeem}
                disabled={redeeming}
                className="w-full h-12 rounded-xl bg-saffron hover:bg-saffron-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {redeeming ? <Loader2 size={18} className="animate-spin" /> : <><Ticket size={16} /> Get Coupon</>}
              </button>
              {redeemResult && (
                <div className="mt-3 rounded-xl bg-forest-light border border-forest/30 px-4 py-3 flex items-start gap-2">
                  <CheckCircle2 size={16} className="text-forest mt-0.5 shrink-0" />
                  <p className="text-sm font-semibold text-forest">{redeemResult}</p>
                </div>
              )}
              {error && (
                <p className="mt-3 text-sm text-crimson font-medium">{error}</p>
              )}
            </div>
          </section>
        )}

        {/* My Coupons */}
        <section className="bg-paper border border-border rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h2 className="font-bold text-base text-ink">My Coupons</h2>
            {coupons.length > 0 && (
              <span className="bg-saffron-light text-saffron text-xs font-bold px-2.5 py-0.5 rounded-full">{coupons.length}</span>
            )}
          </div>

          {coupons.length === 0 ? (
            <div className="py-10 flex flex-col items-center gap-2 text-center px-6">
              <div className="w-10 h-10 bg-paper-dark rounded-2xl flex items-center justify-center mb-1">
                <Ticket size={18} className="text-ink-soft" />
              </div>
              <p className="text-sm font-semibold text-ink">No coupons yet</p>
              <p className="text-xs text-ink-soft">Earn points by ordering, then redeem them here.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {coupons.map((coupon) => {
                const expired = new Date(coupon.valid_to) < new Date();
                return (
                  <div key={coupon.id} className={`flex items-center gap-3 px-4 py-3.5 ${expired ? 'opacity-50' : ''}`}>
                    <div className="flex-1 min-w-0">
                      <p className="font-mono font-bold text-ink text-base tracking-widest truncate">{coupon.code}</p>
                      <p className="text-xs mt-0.5">
                        <span className="text-forest font-semibold">Rs {Number(coupon.value).toLocaleString()} off</span>
                        <span className="text-ink-soft"> · {expired ? 'Expired' : `Expires ${new Date(coupon.valid_to).toLocaleDateString('en', { month: 'short', day: 'numeric' })}`}</span>
                      </p>
                    </div>
                    {!expired && (
                      <button
                        onClick={() => copyCode(coupon.code)}
                        aria-label="Copy coupon code"
                        className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                          copiedCode === coupon.code
                            ? 'bg-forest-light text-forest'
                            : 'bg-paper-dark text-ink-soft hover:bg-saffron-light hover:text-saffron'
                        }`}
                      >
                        {copiedCode === coupon.code ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Points History — collapsed by default */}
        {ledger.length > 0 && (
          <section className="rounded-2xl border overflow-hidden" style={{ backgroundColor: 'var(--customer-surface)', borderColor: 'var(--customer-border)' }}>
            <button
              onClick={() => setShowHistory((v) => !v)}
              className="w-full px-4 py-3.5 flex items-center justify-between"
            >
              <h2 className="font-bold text-sm text-ink">Points History</h2>
              {showHistory ? <ChevronUp size={16} className="text-ink-soft" /> : <ChevronDown size={16} className="text-ink-soft" />}
            </button>
            {showHistory && (
              <div className="divide-y divide-border border-t border-border">
                {ledger.slice(0, 20).map((entry) => {
                  const isEarn = entry.type === 'earn' || (entry.type === 'adjustment' && entry.points > 0);
                  const isDeduct = entry.type === 'redeem' || entry.type === 'expire' || (entry.type === 'adjustment' && entry.points < 0);
                  const label = entry.description
                    || (entry.type === 'earn' ? 'Points earned' : entry.type === 'redeem' ? 'Redeemed for coupon' : entry.type === 'expire' ? 'Points expired' : 'Adjustment');
                  return (
                    <div key={entry.id} className="flex items-center justify-between px-4 py-3 gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{label}</p>
                        <p className="text-xs text-ink-soft mt-0.5">
                          {new Date(entry.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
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
