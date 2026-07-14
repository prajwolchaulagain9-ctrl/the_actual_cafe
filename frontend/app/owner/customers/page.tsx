'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Loader2, Users, TrendingUp, Wallet, X, Eye, PlusCircle, CreditCard,
  Phone, Mail, Save, Clock3, NotebookPen, Search, Download, Crown,
  AlertTriangle, Star, UserCheck, MessageCircle,
} from 'lucide-react';
import { BarChart, Bar, CartesianGrid, LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { downloadTextFile } from '@/lib/export';
import {
  addCustomerCharge, getCustomerCrm, getCustomerVisitAnalytics, listCustomers, recordCustomerPayment,
  updateCustomerNote, type Customer, type CustomerCrm, type CustomerVisitAnalytics,
} from '@/lib/services/customerService';
import { getLoyaltyRule, updateLoyaltyRule, type LoyaltyRule } from '@/lib/services/loyaltyService';
import FeatureGate from '@/components/shared/FeatureGate';
import WhatsAppMessagePanel from '@/components/shared/WhatsAppMessagePanel';
import { Toast, type ToastType } from '@/components/shared';

function money(value: number | string) { return Number(value || 0); }
function formatMoney(value: number | string) {
  return `Rs. ${money(value).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}
function shortMoney(value: number | string) {
  const v = money(value);
  return v >= 1000 ? `Rs. ${(v / 1000).toFixed(1)}k` : `Rs. ${v.toFixed(0)}`;
}

function shortNumber(value: number) {
  return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value.toString();
}

function formatDayLabel(value: string) {
  const d = new Date(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

type CustomerSegment = 'top-spenders' | 'regular' | 'at-risk';

function getSegment(c: Customer): CustomerSegment {
  const spent = money(c.total_spent);
  const ageDays = (Date.now() - new Date(c.created_at).getTime()) / 86400000;
  if (spent > 5000 || c.total_visits > 20) return 'top-spenders';
  if (ageDays > 30 && c.total_visits <= 2) return 'at-risk';
  return 'regular';
}

// ── Khata Modal ─────────────────────────────────────────────────────────────
interface KhataModalProps {
  customer: Customer;
  initialTab: 'charge' | 'payment';
  onClose: () => void;
  onSaved: (crm: CustomerCrm) => void;
}

function KhataModal({ customer, initialTab, onClose, onSaved }: KhataModalProps) {
  const [tab, setTab] = useState<'charge' | 'payment'>(initialTab);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const balance = money(customer.khata_balance);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || isNaN(numericAmount) || numericAmount <= 0 || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const crm = tab === 'charge'
        ? await addCustomerCharge(customer.id, numericAmount, note.trim() || undefined)
        : await recordCustomerPayment(customer.id, numericAmount, note.trim() || undefined);
      onSaved(crm);
      onClose();
    } catch { setError('Could not save khata transaction.'); }
    finally { setSubmitting(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-overlay backdrop-blur-sm">
      <div className="w-full sm:max-w-md bg-paper rounded-t-3xl sm:rounded-2xl border border-border shadow-elevated animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 duration-200">
        <div className="flex items-start justify-between p-5 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-saffron/10 flex items-center justify-center">
              <span className="font-fraunces text-saffron font-bold text-lg">{(customer.name || customer.phone).charAt(0).toUpperCase()}</span>
            </div>
            <div>
              <p className="font-semibold text-ink">{customer.name || 'Guest'}</p>
              <p className="text-xs text-ink-soft">{customer.phone}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-paper-dark text-ink-soft"><X size={18} /></button>
        </div>
        <div className="px-5 py-3 border-b border-border">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-0.5">Khata Balance</p>
          <p className={`font-fraunces text-2xl font-bold ${balance > 0 ? 'text-crimson' : balance < 0 ? 'text-forest' : 'text-ink-soft'}`}>
            {formatMoney(Math.abs(balance))}
          </p>
        </div>
        <div className="flex gap-1 p-4 border-b border-border">
          <button onClick={() => setTab('charge')} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold transition-colors ${tab === 'charge' ? 'bg-saffron text-white' : 'text-ink-soft hover:bg-paper-dark'}`}>
            <PlusCircle size={15} /> Add Charge
          </button>
          <button onClick={() => setTab('payment')} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold transition-colors ${tab === 'payment' ? 'bg-forest text-white' : 'text-ink-soft hover:bg-paper-dark'}`}>
            <CreditCard size={15} /> Record Payment
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 block mb-1.5">Amount (Rs.)</label>
            <input type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={tab === 'charge' ? 'e.g. 250' : 'e.g. 500'} className="w-full h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron bg-paper text-ink text-sm" required />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 block mb-1.5">Note (optional)</label>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tab === 'charge' ? 'e.g. Tuesday lunch' : 'e.g. Cash received'} className="w-full h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron bg-paper text-ink text-sm" />
          </div>
          {error && <p className="text-sm text-crimson">{error}</p>}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 bg-paper-dark text-ink rounded-xl px-4 py-2.5 font-semibold text-sm">Cancel</button>
            <button type="submit" disabled={submitting} className={`flex-1 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold text-white text-sm ${tab === 'charge' ? 'bg-saffron hover:bg-saffron-dark' : 'bg-forest hover:bg-forest/90'} disabled:opacity-60`}>
              {submitting && <Loader2 size={14} className="animate-spin" />}
              {tab === 'charge' ? 'Add Charge' : 'Record Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Detail Sheet ─────────────────────────────────────────────────────────────
interface DetailSheetProps {
  customer: Customer;
  onClose: () => void;
  onOpenKhata: (tab: 'charge' | 'payment') => void;
  onOpenWhatsApp: () => void;
  onCustomerUpdated: (c: Customer) => void;
}

function DetailSheet({ customer, onClose, onOpenKhata, onOpenWhatsApp, onCustomerUpdated }: DetailSheetProps) {
  const [crm, setCrm] = useState<CustomerCrm | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCustomerCrm(customer.id).then((data) => { if (!cancelled) { setCrm(data); setNote(data.note || ''); } }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [customer.id]);

  const current = crm?.customer ?? customer;
  const balance = money(current.khata_balance);
  const spent = money(current.total_spent);

  const saveNote = async () => {
    if (savingNote) return;
    setSavingNote(true);
    try { const updated = await updateCustomerNote(customer.id, note); setCrm(updated); onCustomerUpdated(updated.customer); }
    finally { setSavingNote(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-overlay backdrop-blur-sm">
      <div className="w-full sm:max-w-2xl bg-paper rounded-t-3xl sm:rounded-2xl border border-border shadow-elevated animate-in slide-in-from-bottom-4 duration-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between p-5 border-b border-border sticky top-0 bg-paper z-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-saffron/10 flex items-center justify-center">
              <span className="font-fraunces text-saffron font-bold text-xl">{(current.name || current.phone).charAt(0).toUpperCase()}</span>
            </div>
            <div>
              <p className="font-fraunces text-lg font-bold text-ink">{current.name || 'Guest'}</p>
              <p className="text-xs text-ink-soft">Since {new Date(current.created_at).toLocaleDateString('en-NP', { year: 'numeric', month: 'short' })}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-paper-dark text-ink-soft"><X size={18} /></button>
        </div>

        {loading ? (
          <div className="py-20 flex items-center justify-center"><Loader2 size={24} className="animate-spin text-saffron" /></div>
        ) : (
          <div className="p-5 space-y-5">
            <div className="pb-3 border-b border-border space-y-1.5">
              <div className="flex items-center gap-2 text-sm text-ink"><Phone size={13} className="text-ink-soft" />{current.phone}</div>
              {current.email && <div className="flex items-center gap-2 text-sm text-ink"><Mail size={13} className="text-ink-soft" />{current.email}</div>}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              {[
                { label: 'Visits', value: current.total_visits, cls: 'text-ink' },
                { label: 'Spent', value: formatMoney(spent), cls: 'text-saffron' },
                { label: 'Khata', value: formatMoney(balance), cls: balance > 0 ? 'text-crimson' : balance < 0 ? 'text-forest' : 'text-ink-soft' },
                { label: 'Avg Order', value: formatMoney(crm?.average_order_value || 0), cls: 'text-ink' },
                { label: 'Loyalty Points', value: crm?.loyalty_points_balance ?? 0, cls: 'text-forest' },
                { label: 'Favourite Item', value: crm?.favorite_item_name || '—', cls: 'text-ink' },
              ].map(({ label, value, cls }) => (
                <div key={label} className="rounded-2xl bg-paper-dark p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">{label}</p>
                  <p className={`font-fraunces text-xl font-bold ${cls}`}>{value}</p>
                  {label === 'Favourite Item' && crm?.favorite_item_count ? (
                    <p className="text-xs text-ink-soft mt-0.5">{crm.favorite_item_count} orders</p>
                  ) : null}
                </div>
              ))}
            </div>

            {crm && crm.recent_orders.length >= 2 && (
              <div className="rounded-2xl border border-border p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-ink-soft/60 mb-3">Spending trend</p>
                <ResponsiveContainer width="100%" height={52}>
                  <LineChart data={[...crm.recent_orders].reverse().map((o) => ({ total: money(o.grand_total) }))}>
                    <Line type="monotone" dataKey="total" stroke="#F59E0B" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <LoyaltyRuleCard />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-border p-4">
                <p className="text-sm font-bold text-ink flex items-center gap-2 mb-3"><NotebookPen size={14} className="text-saffron" /> Notes</p>
                {crm?.note_updated_at && <p className="text-[11px] text-ink-soft mb-2">Saved {new Date(crm.note_updated_at).toLocaleDateString()}</p>}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} className="w-full min-h-28 rounded-xl border border-border p-3 text-sm outline-none focus:border-saffron" placeholder="Preferences, follow-ups, visit context…" />
                <button onClick={saveNote} disabled={savingNote} className="mt-3 h-10 px-4 rounded-xl bg-saffron text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60">
                  {savingNote ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save note
                </button>
              </div>

              <div className="rounded-2xl border border-border p-4">
                <p className="text-sm font-bold text-ink flex items-center gap-2 mb-3"><Clock3 size={14} className="text-forest" /> Visit cadence</p>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between rounded-xl bg-paper-dark px-3 py-2.5">
                    <span className="text-ink-soft">Last visit</span>
                    <span className="font-semibold text-ink">{crm?.last_visit_at ? new Date(crm.last_visit_at).toLocaleDateString() : 'No visits yet'}</span>
                  </div>
                  <div className="flex justify-between rounded-xl bg-paper-dark px-3 py-2.5">
                    <span className="text-ink-soft">Frequency</span>
                    <span className="font-semibold text-ink">{crm?.visit_frequency_days ? `Every ${Number(crm.visit_frequency_days).toFixed(0)} days` : 'Insufficient history'}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-border p-4">
                <p className="text-sm font-bold text-ink mb-3">Recent orders</p>
                <div className="space-y-2">
                  {crm?.recent_orders.length ? crm.recent_orders.map((order) => (
                    <div key={order.id} className="rounded-xl bg-paper-dark px-3 py-2.5 flex justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink text-sm">#{order.id.slice(0, 8).toUpperCase()}</p>
                        <p className="text-xs text-ink-soft mt-0.5">{new Date(order.created_at).toLocaleDateString()} · {order.item_count} items</p>
                      </div>
                      <p className="font-semibold text-ink text-sm shrink-0">{formatMoney(order.grand_total)}</p>
                    </div>
                  )) : <p className="text-sm text-ink-soft">No orders yet.</p>}
                </div>
              </div>

              <div className="rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-bold text-ink">Khata</p>
                  <div className="flex gap-2">
                    <button onClick={() => onOpenKhata('charge')} className="h-8 px-2.5 rounded-xl bg-saffron text-white text-xs font-bold">+ Charge</button>
                    <button onClick={() => onOpenKhata('payment')} className="h-8 px-2.5 rounded-xl bg-forest text-white text-xs font-bold">Payment</button>
                  </div>
                </div>
                <div className="space-y-2">
                  {crm?.khata_transactions.length ? crm.khata_transactions.map((tx) => (
                    <div key={tx.id} className="rounded-xl bg-paper-dark px-3 py-2.5 flex justify-between gap-3">
                      <div>
                        <p className="font-semibold capitalize text-ink text-sm">{tx.type}</p>
                        <p className="text-xs text-ink-soft">{tx.description || 'No note'} · {new Date(tx.created_at).toLocaleDateString()}</p>
                      </div>
                      <p className={`font-bold text-sm shrink-0 ${tx.type === 'payment' ? 'text-forest' : 'text-crimson'}`}>{formatMoney(tx.amount)}</p>
                    </div>
                  )) : <p className="text-sm text-ink-soft">No khata activity.</p>}
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button onClick={() => onOpenKhata('charge')} className="flex-1 bg-saffron text-white rounded-xl px-4 py-2.5 font-semibold text-sm flex items-center justify-center gap-2"><Wallet size={15} /> Khata</button>
              <button onClick={onOpenWhatsApp} className="flex-1 bg-[#25D366] text-white rounded-xl px-4 py-2.5 font-semibold text-sm flex items-center justify-center gap-2"><MessageCircle size={15} /> WhatsApp</button>
              <button onClick={onClose} className="flex-1 bg-paper-dark text-ink rounded-xl px-4 py-2.5 font-semibold text-sm">Close</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Customer Row ─────────────────────────────────────────────────────────────
function CustomerRow({ customer, onViewDetail, onOpenKhata, onOpenWhatsApp }: { customer: Customer; onViewDetail: () => void; onOpenKhata: (tab: 'charge' | 'payment') => void; onOpenWhatsApp: () => void }) {
  const balance = money(customer.khata_balance);
  const spent = money(customer.total_spent);
  const seg = getSegment(customer);

  const segBadge = seg === 'top-spenders'
    ? <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-saffron/10 text-saffron"><Crown size={8} /> VIP</span>
    : seg === 'at-risk'
      ? <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-crimson/10 text-crimson">At Risk</span>
      : null;

  return (
    <div className="bg-paper rounded-2xl border border-border p-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-saffron/10 flex items-center justify-center shrink-0">
          <span className="font-fraunces text-saffron font-bold">{(customer.name || customer.phone).charAt(0).toUpperCase()}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="font-semibold text-ink text-sm truncate">{customer.name || 'Guest'}</p>
            {segBadge}
          </div>
          <p className="text-ink-soft text-xs truncate">{customer.phone}</p>
        </div>

        <div className="hidden sm:flex items-center gap-5 mx-2">
          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/50">Visits</p>
            <p className="font-fraunces text-base font-bold text-ink mt-0.5">{customer.total_visits}</p>
          </div>
          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/50">Spent</p>
            <p className="font-fraunces text-base font-bold text-saffron mt-0.5">{shortMoney(spent)}</p>
          </div>
          {balance !== 0 && (
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/50">Khata</p>
              <p className={`font-fraunces text-base font-bold mt-0.5 ${balance > 0 ? 'text-crimson' : 'text-forest'}`}>{shortMoney(Math.abs(balance))}</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button onClick={onViewDetail} title="View details" className="p-2 rounded-xl text-ink-soft hover:bg-saffron/10 hover:text-saffron transition-colors"><Eye size={16} /></button>
          <button onClick={onOpenWhatsApp} title="Send WhatsApp" className="p-2 rounded-xl text-ink-soft hover:bg-[#25D366]/10 hover:text-[#25D366] transition-colors"><MessageCircle size={16} /></button>
          <button onClick={() => onOpenKhata('charge')} title="Add charge" className="p-2 rounded-xl text-ink-soft hover:bg-saffron/10 hover:text-saffron transition-colors"><PlusCircle size={16} /></button>
          <button onClick={() => onOpenKhata('payment')} title="Record payment" className="p-2 rounded-xl text-ink-soft hover:bg-forest/10 hover:text-forest transition-colors"><CreditCard size={16} /></button>
        </div>
      </div>

      {/* Mobile spend row */}
      <div className="sm:hidden flex items-center gap-4 mt-3 pt-3 border-t border-border text-xs">
        <span className="flex items-center gap-1 text-ink-soft"><TrendingUp size={12} /><span className="font-semibold text-ink">{customer.total_visits} visits</span></span>
        <span className="font-fraunces font-bold text-saffron">{shortMoney(spent)}</span>
        {balance !== 0 && <span className={`ml-auto font-semibold ${balance > 0 ? 'text-crimson' : 'text-forest'}`}>{balance > 0 ? 'Owes' : 'Credit'} {shortMoney(Math.abs(balance))}</span>}
      </div>
    </div>
  );
}

// ── Segment Card ─────────────────────────────────────────────────────────────
function SegmentCard({ icon, label, count, sublabel, color, active, onClick }: {
  icon: React.ReactNode; label: string; count: number; sublabel: string;
  color: string; active: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left transition-all duration-200 w-full ${active ? `${color} border-current/20 shadow-md` : 'bg-paper border-border hover:border-border-strong hover:shadow-sm'}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${active ? 'bg-white/20' : 'bg-paper-dark'}`}>{icon}</div>
        <span className={`font-fraunces text-2xl font-bold ${active ? 'text-current' : 'text-ink'}`}>{count}</span>
      </div>
      <p className={`font-bold text-sm ${active ? '' : 'text-ink'}`}>{label}</p>
      <p className={`text-xs mt-0.5 ${active ? 'opacity-70' : 'text-ink-soft'}`}>{sublabel}</p>
    </button>
  );
}



function LoyaltyRuleCard() {
  const [rule, setRule] = useState<LoyaltyRule | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getLoyaltyRule()
      .then((data) => { if (!cancelled) setRule(data); })
      .catch(() => { if (!cancelled) setError('Could not load loyalty rule.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const setField = (key: keyof LoyaltyRule, value: string | number | boolean | null) => {
    if (!rule) return;
    setRule({ ...rule, [key]: value });
  };

  const save = async () => {
    if (!rule || saving) return;
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const updated = await updateLoyaltyRule({
        name: rule.name,
        earn_rate: rule.earn_rate,
        redeem_rate: rule.redeem_rate,
        minimum_points: rule.minimum_points,
        is_active: rule.is_active,
      });
      setRule(updated);
      setSuccess(true);
    } catch {
      setError('Could not save loyalty rule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-paper shadow-card p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Loyalty rule</p>
          <h2 className="font-fraunces text-lg font-bold text-ink">Quick setup</h2>
          <p className="text-xs text-ink-soft mt-0.5">Set loyalty rules here without opening a separate settings page.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/owner/loyalty" className="text-xs font-semibold text-saffron hover:underline">Advanced settings</Link>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <span className="text-xs text-ink-soft">Active</span>
            <button
              type="button"
              onClick={() => rule && setField('is_active', !rule.is_active)}
              className={`w-10 h-6 rounded-full p-0.5 transition-colors ${rule?.is_active ? 'bg-forest' : 'bg-border-strong'}`}
            >
              <span className={`block w-5 h-5 bg-white rounded-full shadow transition-transform ${rule?.is_active ? 'translate-x-4' : 'translate-x-0'}`} />
            </button>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="py-8 flex items-center justify-center text-ink-soft"><Loader2 size={18} className="animate-spin text-saffron mr-2" /> Loading rule…</div>
      ) : rule ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Earn rate</span>
            <input
              type="number"
              step="0.0001"
              min="0"
              value={rule.earn_rate as string | number | ''}
              onChange={(e) => setField('earn_rate', e.target.value === '' ? 0 : Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron"
            />
            <p className="text-[11px] text-ink-soft">Points per Rs spent</p>
          </label>
          <label className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Redeem rate</span>
            <input
              type="number"
              step="0.0001"
              min="0"
              value={rule.redeem_rate as string | number | ''}
              onChange={(e) => setField('redeem_rate', e.target.value === '' ? 0 : Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron"
            />
            <p className="text-[11px] text-ink-soft">Rs off per point</p>
          </label>
          <label className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Minimum points</span>
            <input
              type="number"
              min="0"
              value={rule.minimum_points}
              onChange={(e) => setField('minimum_points', e.target.value === '' ? 0 : Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron"
            />
            <p className="text-[11px] text-ink-soft">Minimum balance to redeem</p>
          </label>
          <div className="md:col-span-3 flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-ink-soft">
              {success ? 'Saved.' : 'Simple rule: set the earn and redeem math, then save.'}
            </div>
            <button
              onClick={save}
              disabled={saving}
              className="h-10 px-4 rounded-xl bg-saffron text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
            </button>
          </div>
          {error && <p className="md:col-span-3 text-sm text-crimson">{error}</p>}
          {!error && success && <p className="md:col-span-3 text-sm text-forest">Loyalty rule saved successfully.</p>}
        </div>
      ) : (
        <p className="text-sm text-crimson">Could not load loyalty rule.</p>
      )}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
type ModalState =
  | { type: 'none' }
  | { type: 'detail'; customer: Customer }
  | { type: 'khata'; customer: Customer; tab: 'charge' | 'payment' }
  | { type: 'whatsapp'; customer: Customer };
type ActiveView = 'all' | CustomerSegment;

function CustomersContent() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [visitAnalytics, setVisitAnalytics] = useState<CustomerVisitAnalytics | null>(null);
  const [visitDays, setVisitDays] = useState<7 | 14 | 30>(7);
  const [visitLoading, setVisitLoading] = useState(true);
  const [modal, setModal] = useState<ModalState>({ type: 'none' });
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'spent' | 'visits' | 'khata' | 'newest'>('spent');
  const [activeView, setActiveView] = useState<ActiveView>('all');

  useEffect(() => {
    listCustomers()
      .then((data) => { setCustomers(data); })
      .catch(() => setToast({ msg: 'Could not load customers.', type: 'error' }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setVisitLoading(true);
    getCustomerVisitAnalytics(visitDays)
      .then((data) => { if (!cancelled) setVisitAnalytics(data); })
      .catch(() => { if (!cancelled) setVisitAnalytics(null); })
      .finally(() => { if (!cancelled) setVisitLoading(false); });
    return () => { cancelled = true; };
  }, [visitDays]);

  const updateCustomer = (next: Customer) => setCustomers((cur) => cur.map((r) => r.id === next.id ? next : r));
  const handleCrmSaved = (crm: CustomerCrm) => { updateCustomer(crm.customer); setToast({ msg: 'Customer updated.', type: 'success' }); };

  // Derived segment counts
  const topSpenders = useMemo(() => customers.filter((c) => getSegment(c) === 'top-spenders').sort((a, b) => money(b.total_spent) - money(a.total_spent)), [customers]);
  const regulars = useMemo(() => customers.filter((c) => getSegment(c) === 'regular'), [customers]);
  const atRisk = useMemo(() => customers.filter((c) => getSegment(c) === 'at-risk'), [customers]);
  const loyalCustomers = useMemo(() => customers.filter((c) => c.total_visits >= 5), [customers]);
  const returningCustomers = useMemo(() => customers.filter((c) => c.total_visits >= 2), [customers]);
  const newCustomers = useMemo(() => customers.filter((c) => c.total_visits <= 1), [customers]);
  const customersWithDebt = useMemo(() => customers.filter((c) => money(c.khata_balance) > 0), [customers]);
  const customersWithCredit = useMemo(() => customers.filter((c) => money(c.khata_balance) < 0), [customers]);
  const customersWithEmail = useMemo(() => customers.filter((c) => Boolean(c.email)), [customers]);
  const totalKhata = useMemo(() => customers.reduce((s, c) => s + money(c.khata_balance), 0), [customers]);
  const totalSpent = useMemo(() => customers.reduce((s, c) => s + money(c.total_spent), 0), [customers]);
  const totalVisits = useMemo(() => customers.reduce((s, c) => s + c.total_visits, 0), [customers]);
  const avgSpentPerCustomer = customers.length ? totalSpent / customers.length : 0;
  const avgVisitsPerCustomer = customers.length ? totalVisits / customers.length : 0;
  const repeatRate = customers.length ? returningCustomers.length / customers.length : 0;
  const visitChartData = useMemo(() => (visitAnalytics?.daily ?? []).map((row) => ({
    day: formatDayLabel(row.day),
    visits: row.visits,
    unique_customers: row.unique_customers,
  })), [visitAnalytics]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = activeView === 'all' ? customers
      : activeView === 'top-spenders' ? topSpenders
      : activeView === 'regular' ? regulars
      : atRisk;
    if (q) list = list.filter((c) => (c.name ?? '').toLowerCase().includes(q) || c.phone.includes(q));
    return [...list].sort((a, b) => {
      if (sortBy === 'spent') return money(b.total_spent) - money(a.total_spent);
      if (sortBy === 'visits') return b.total_visits - a.total_visits;
      if (sortBy === 'khata') return money(b.khata_balance) - money(a.khata_balance);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [customers, search, sortBy, activeView, topSpenders, regulars, atRisk]);

  const handleExportCsv = () => {
    const header = 'Name,Phone,Email,Visits,Total Spent,Khata Balance,Segment,Created At,Repeat Customer,Has Email';
    const rows = filteredCustomers.map((c) => [
      (c.name ?? '').replace(/,/g, ' '),
      c.phone,
      (c.email ?? '').replace(/,/g, ' '),
      c.total_visits,
      money(c.total_spent).toFixed(0),
      money(c.khata_balance).toFixed(0),
      getSegment(c),
      new Date(c.created_at).toLocaleDateString(),
      c.total_visits >= 2 ? 'Yes' : 'No',
      c.email ? 'Yes' : 'No',
    ].join(','));
    downloadTextFile('customers.csv', [header, ...rows].join('\n'), 'text/csv');
  };

  return (
    <>
      <div className="min-h-screen bg-paper pb-24">
        {/* Header */}
        <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-fraunces text-2xl font-bold text-ink">Customers</h1>
            {!loading && <span className="inline-flex items-center gap-1 bg-saffron/10 text-saffron text-xs font-bold px-2.5 py-1 rounded-full"><Users size={12} />{customers.length}</span>}
            {!loading && customers.length > 0 && (
              <button onClick={handleExportCsv} className="ml-auto h-9 px-3 rounded-xl border border-border text-xs font-bold text-ink-soft hover:bg-paper-dark flex items-center gap-1.5">
                <Download size={13} /> Export CSV
              </button>
            )}
          </div>
        </div>

        <div className="px-5 md:px-8 pt-6 max-w-5xl mx-auto space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-24"><Loader2 size={28} className="animate-spin text-saffron" /></div>
          ) : customers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-16 h-16 rounded-2xl bg-saffron/10 flex items-center justify-center mb-4"><Users size={32} className="text-saffron" /></div>
              <h3 className="font-fraunces text-lg font-bold text-ink mb-1">No customers yet</h3>
              <p className="text-ink-soft text-sm max-w-xs">Customers are tracked automatically when they scan your QR code.</p>
            </div>
          ) : (
            <>
              {/* Summary stats */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Quick analytics</p>
                  <p className="text-xs text-ink-soft">Tap a filter below to narrow the list</p>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-paper rounded-2xl border border-border p-4 shadow-card">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Total Customers</p>
                    <p className="font-fraunces text-2xl font-bold text-ink mt-1">{shortNumber(customers.length)}</p>
                  </div>
                  <div className="bg-paper rounded-2xl border border-border p-4 shadow-card">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Total Spent</p>
                    <p className="font-fraunces text-2xl font-bold text-saffron mt-1">{shortMoney(totalSpent)}</p>
                  </div>
                  <div className="bg-paper rounded-2xl border border-border p-4 shadow-card">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Avg Spend / Customer</p>
                    <p className="font-fraunces text-2xl font-bold text-saffron mt-1">{shortMoney(avgSpentPerCustomer)}</p>
                  </div>
                  <div className="bg-paper rounded-2xl border border-border p-4 shadow-card">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Avg Visits / Customer</p>
                    <p className="font-fraunces text-2xl font-bold text-ink mt-1">{avgVisitsPerCustomer.toFixed(1)}</p>
                  </div>
                  <div className={`rounded-2xl border p-4 shadow-card ${totalKhata > 0 ? 'bg-crimson/5 border-crimson/20' : totalKhata < 0 ? 'bg-forest/5 border-forest/20' : 'bg-paper border-border'}`}>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Net Khata</p>
                    <p className={`font-fraunces text-2xl font-bold mt-1 ${totalKhata > 0 ? 'text-crimson' : totalKhata < 0 ? 'text-forest' : 'text-ink-soft'}`}>{shortMoney(Math.abs(totalKhata))}</p>
                    <p className="text-xs text-ink-soft mt-0.5">{totalKhata > 0 ? 'owed to you' : totalKhata < 0 ? 'credit balance' : 'settled'}</p>
                  </div>
                  <div className="bg-paper rounded-2xl border border-border p-4 shadow-card">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Repeat Rate</p>
                    <p className="font-fraunces text-2xl font-bold text-forest mt-1">{Math.round(repeatRate * 100)}%</p>
                    <p className="text-xs text-ink-soft mt-0.5">{returningCustomers.length} returning customers</p>
                  </div>
                  <div className="bg-paper rounded-2xl border border-border p-4 shadow-card">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">VIP Customers</p>
                    <p className="font-fraunces text-2xl font-bold text-saffron mt-1">{shortNumber(topSpenders.length)}</p>
                    <p className="text-xs text-ink-soft mt-0.5">{loyalCustomers.length} loyal, {newCustomers.length} new</p>
                  </div>
                  <div className="bg-paper rounded-2xl border border-border p-4 shadow-card">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Khata Accounts</p>
                    <p className="font-fraunces text-2xl font-bold text-crimson mt-1">{shortNumber(customersWithDebt.length)}</p>
                    <p className="text-xs text-ink-soft mt-0.5">{customersWithCredit.length} in credit</p>
                  </div>
                  <div className="bg-paper rounded-2xl border border-border p-4 shadow-card">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Email Coverage</p>
                    <p className="font-fraunces text-2xl font-bold text-ink mt-1">{customers.length ? `${Math.round((customersWithEmail.length / customers.length) * 100)}%` : '0%'}</p>
                    <p className="text-xs text-ink-soft mt-0.5">{customersWithEmail.length} customers reachable by email</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-paper shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h2 className="text-base font-bold text-ink flex items-center gap-2"><TrendingUp size={16} className="text-saffron" /> Day-wise visits</h2>
                    <p className="text-xs text-ink-soft mt-0.5">See how many customers visited each day.</p>
                  </div>
                  <div className="flex items-center gap-1 bg-paper-dark border border-border rounded-xl p-1">
                    {[7, 14, 30].map((days) => (
                      <button
                        key={days}
                        onClick={() => setVisitDays(days as 7 | 14 | 30)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${visitDays === days ? 'bg-saffron text-white shadow-sm' : 'text-ink-soft hover:text-ink'}`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                    <div className="rounded-2xl bg-paper-dark p-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Total Visits</p>
                      <p className="font-fraunces text-2xl font-bold text-ink mt-1">{visitAnalytics ? shortNumber(visitAnalytics.total_visits) : '—'}</p>
                    </div>
                    <div className="rounded-2xl bg-paper-dark p-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Today&apos;s Visits</p>
                      <p className="font-fraunces text-2xl font-bold text-saffron mt-1">{visitAnalytics ? shortNumber(visitAnalytics.today_visits) : '—'}</p>
                    </div>
                    <div className="rounded-2xl bg-paper-dark p-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Unique Visitors</p>
                      <p className="font-fraunces text-2xl font-bold text-forest mt-1">{visitAnalytics ? shortNumber(visitAnalytics.unique_customers) : '—'}</p>
                    </div>
                    <div className="rounded-2xl bg-paper-dark p-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Returning</p>
                      <p className="font-fraunces text-2xl font-bold text-crimson mt-1">{visitAnalytics ? shortNumber(visitAnalytics.returning_customers) : '—'}</p>
                    </div>
                  </div>
                  <div className="h-56">
                    {visitLoading ? (
                      <div className="h-full flex items-center justify-center text-sm text-ink-soft">Loading visit analytics…</div>
                    ) : visitChartData.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={visitChartData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                          <XAxis dataKey="day" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                          <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} allowDecimals={false} />
                          <Tooltip formatter={(v, name) => [v, name === 'unique_customers' ? 'Unique visitors' : 'Visits']} />
                          <Bar dataKey="visits" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={28} name="visits" />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-sm text-ink-soft">No visit analytics yet.</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Segment overview — clickable filter cards */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-3">Quick filters</p>
                <div className="grid grid-cols-3 gap-3">
                  <SegmentCard
                    icon={<Crown size={16} className={activeView === 'top-spenders' ? 'text-saffron-dark' : 'text-saffron'} />}
                    label="VIPs"
                    count={topSpenders.length}
                    sublabel={topSpenders[0] ? `#1 — ${topSpenders[0].name || topSpenders[0].phone.slice(-4)}` : 'No VIPs yet'}
                    color="bg-saffron/10 text-saffron-dark border-saffron/30"
                    active={activeView === 'top-spenders'}
                    onClick={() => { setActiveView(activeView === 'top-spenders' ? 'all' : 'top-spenders'); setSortBy('spent'); }}
                  />
                  <SegmentCard
                    icon={<UserCheck size={16} className={activeView === 'regular' ? 'text-forest-dark' : 'text-forest'} />}
                    label="Regulars"
                    count={regulars.length}
                    sublabel="2+ visits"
                    color="bg-forest/10 text-forest-dark border-forest/30"
                    active={activeView === 'regular'}
                    onClick={() => { setActiveView(activeView === 'regular' ? 'all' : 'regular'); setSortBy('visits'); }}
                  />
                  <SegmentCard
                    icon={<AlertTriangle size={16} className={activeView === 'at-risk' ? 'text-crimson' : 'text-crimson/70'} />}
                    label="At Risk"
                    count={atRisk.length}
                    sublabel="Haven't returned"
                    color="bg-crimson/10 text-crimson border-crimson/30"
                    active={activeView === 'at-risk'}
                    onClick={() => { setActiveView(activeView === 'at-risk' ? 'all' : 'at-risk'); setSortBy('newest'); }}
                  />
                </div>
              </div>

              {/* Top 3 quick-view when on top-spenders */}
              {activeView === 'top-spenders' && topSpenders.length > 0 && (
                <div className="rounded-2xl border border-saffron/20 bg-saffron/5 p-4">
                  <p className="text-xs font-bold text-saffron uppercase tracking-widest mb-3 flex items-center gap-1.5"><Star size={12} /> Top Spenders</p>
                  <div className="flex flex-col gap-2">
                    {topSpenders.slice(0, 3).map((c, i) => (
                      <div key={c.id} className="flex items-center gap-3 bg-paper rounded-xl px-3 py-2.5">
                        <span className="font-fraunces text-lg font-bold text-saffron/50 w-5 text-center">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-ink text-sm truncate">{c.name || 'Guest'}</p>
                          <p className="text-xs text-ink-soft">{c.total_visits} visits</p>
                        </div>
                        <p className="font-fraunces font-bold text-saffron">{shortMoney(c.total_spent)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* At-risk quick note */}
              {activeView === 'at-risk' && atRisk.length > 0 && (
                <div className="rounded-2xl border border-crimson/20 bg-crimson/5 px-4 py-3 text-sm text-ink-soft">
                  These customers visited but haven&apos;t returned in 30+ days. Consider a personal follow-up or discount.
                </div>
              )}

              {/* Search + Sort */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative flex-1 min-w-[160px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
                  <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or phone…"
                    className="w-full h-9 pl-8 pr-3 rounded-xl border border-border bg-paper text-sm text-ink outline-none focus:border-saffron" />
                </div>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="h-9 px-3 rounded-xl border border-border bg-paper text-sm text-ink-soft outline-none focus:border-saffron">
                  <option value="spent">Top Spenders first</option>
                  <option value="visits">Most Visits first</option>
                  <option value="khata">Khata Balance</option>
                  <option value="newest">Newest first</option>
                </select>
                {(search || activeView !== 'all') && (
                  <button onClick={() => { setSearch(''); setActiveView('all'); }} className="h-9 px-3 rounded-xl border border-border text-xs font-bold text-ink-soft hover:bg-paper-dark flex items-center gap-1"><X size={12} /> Clear</button>
                )}
              </div>

              {/* Customer list */}
              {filteredCustomers.length === 0 ? (
                <div className="flex flex-col items-center py-14 text-center">
                  <Search size={28} className="text-ink-soft/40 mb-3" />
                  <p className="text-sm text-ink-soft">No customers match your filter.</p>
                </div>
              ) : (
                <div className="space-y-3 pb-6">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">
                    {filteredCustomers.length} {activeView !== 'all' ? (activeView === 'top-spenders' ? 'top spender' : activeView === 'regular' ? 'regular' : 'at-risk') + (filteredCustomers.length !== 1 ? 's' : '') : 'customer' + (filteredCustomers.length !== 1 ? 's' : '')}
                  </p>
                  {filteredCustomers.map((c) => (
                    <CustomerRow
                      key={c.id}
                      customer={c}
                      onViewDetail={() => setModal({ type: 'detail', customer: c })}
                      onOpenKhata={(tab) => setModal({ type: 'khata', customer: c, tab })}
                      onOpenWhatsApp={() => setModal({ type: 'whatsapp', customer: c })}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {modal.type === 'detail' && <DetailSheet customer={modal.customer} onClose={() => setModal({ type: 'none' })} onOpenKhata={(tab) => setModal({ type: 'khata', customer: modal.customer, tab })} onOpenWhatsApp={() => setModal({ type: 'whatsapp', customer: modal.customer })} onCustomerUpdated={updateCustomer} />}
      {modal.type === 'khata' && <KhataModal customer={modal.customer} initialTab={modal.tab} onClose={() => setModal({ type: 'none' })} onSaved={handleCrmSaved} />}
      {modal.type === 'whatsapp' && <WhatsAppMessagePanel customerId={modal.customer.id} onClose={() => setModal({ type: 'none' })} title="Customer WhatsApp" />}
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}

export default function CustomerAnalyticsPage() {
  return (
    <FeatureGate feature="customers">
      <CustomersContent />
    </FeatureGate>
  );
}
