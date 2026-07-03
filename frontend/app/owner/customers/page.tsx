'use client';

import { useEffect, useState } from 'react';
import {
  Loader2,
  Users,
  TrendingUp,
  Wallet,
  X,
  Eye,
  PlusCircle,
  CreditCard,
  Phone,
  Mail,
} from 'lucide-react';
import { listCustomers, type Customer } from '@/lib/services/customerService';
import FeatureGate from '@/components/shared/FeatureGate';

// ─── Khata Modal ─────────────────────────────────────────────────────────────

interface KhataModalProps {
  customer: Customer;
  onClose: () => void;
}

function KhataModal({ customer, onClose }: KhataModalProps) {
  const [tab, setTab] = useState<'charge' | 'payment'>('charge');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const balance = Number(customer.khata_balance);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) return;
    setSubmitting(true);
    // Placeholder — wire to real API when endpoint is available
    setTimeout(() => {
      setSubmitting(false);
      onClose();
    }, 800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-overlay backdrop-blur-sm">
      <div className="w-full sm:max-w-md bg-paper rounded-t-3xl sm:rounded-2xl border border-border shadow-elevated animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-saffron/10 flex items-center justify-center">
              <span className="font-fraunces text-saffron font-bold text-lg">
                {(customer.name || customer.phone).charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <p className="font-semibold text-ink leading-tight">{customer.name || 'Guest'}</p>
              <p className="text-xs text-ink-soft">{customer.phone}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-paper-dark text-ink-soft transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Balance */}
        <div className="px-5 py-4 bg-paper border-b border-border">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">
            Current Khata Balance
          </p>
          <p
            className={`font-fraunces text-2xl font-bold ${
              balance > 0 ? 'text-crimson' : balance < 0 ? 'text-forest' : 'text-ink-soft'
            }`}
          >
            Rs. {Math.abs(balance).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            {balance > 0 && (
              <span className="ml-2 text-sm font-jakarta font-normal text-crimson/70">(owes you)</span>
            )}
            {balance < 0 && (
              <span className="ml-2 text-sm font-jakarta font-normal text-forest/70">(credit)</span>
            )}
            {balance === 0 && (
              <span className="ml-2 text-sm font-jakarta font-normal text-ink-soft">(settled)</span>
            )}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-4 border-b border-border bg-paper">
          <button
            onClick={() => setTab('charge')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'charge'
                ? 'bg-saffron text-white'
                : 'text-ink-soft hover:bg-paper-dark'
            }`}
          >
            <PlusCircle size={15} />
            Add Charge
          </button>
          <button
            onClick={() => setTab('payment')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'payment'
                ? 'bg-forest text-white'
                : 'text-ink-soft hover:bg-paper-dark'
            }`}
          >
            <CreditCard size={15} />
            Record Payment
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 block mb-1.5">
              Amount (Rs.)
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={tab === 'charge' ? 'e.g. 250' : 'e.g. 500'}
              className="w-full h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron bg-paper text-ink text-sm transition-colors"
              required
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 block mb-1.5">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tab === 'charge' ? 'e.g. Tuesday lunch' : 'e.g. Cash received'}
              className="w-full h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron bg-paper text-ink text-sm transition-colors"
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-paper-dark text-ink rounded-xl px-4 py-2.5 font-semibold hover:bg-border transition-colors text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold text-white text-sm transition-colors ${
                tab === 'charge'
                  ? 'bg-saffron hover:bg-saffron-dark'
                  : 'bg-forest hover:bg-forest/90'
              } disabled:opacity-60`}
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              {tab === 'charge' ? 'Add Charge' : 'Record Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Customer Detail Sheet ────────────────────────────────────────────────────

interface DetailSheetProps {
  customer: Customer;
  onClose: () => void;
  onOpenKhata: () => void;
}

function DetailSheet({ customer, onClose, onOpenKhata }: DetailSheetProps) {
  const balance = Number(customer.khata_balance);
  const spent = Number(customer.total_spent);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-overlay backdrop-blur-sm">
      <div className="w-full sm:max-w-md bg-paper rounded-t-3xl sm:rounded-2xl border border-border shadow-elevated animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-saffron/10 flex items-center justify-center">
              <span className="font-fraunces text-saffron font-bold text-xl">
                {(customer.name || customer.phone).charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <p className="font-fraunces text-lg font-bold text-ink leading-tight">
                {customer.name || 'Guest'}
              </p>
              <p className="text-xs text-ink-soft">
                Customer since {new Date(customer.created_at).toLocaleDateString('en-NP', { year: 'numeric', month: 'short' })}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-paper-dark text-ink-soft transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Contact */}
        <div className="px-5 py-4 border-b border-border space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-2">Contact</p>
          <div className="flex items-center gap-2 text-sm text-ink">
            <Phone size={14} className="text-ink-soft" />
            {customer.phone}
          </div>
          {customer.email && (
            <div className="flex items-center gap-2 text-sm text-ink">
              <Mail size={14} className="text-ink-soft" />
              {customer.email}
            </div>
          )}
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-3 divide-x divide-border border-b border-border">
          <div className="px-4 py-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Visits</p>
            <p className="font-fraunces text-xl font-bold text-ink">{customer.total_visits}</p>
          </div>
          <div className="px-4 py-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Spent</p>
            <p className="font-fraunces text-xl font-bold text-saffron">
              Rs. {spent >= 1000 ? `${(spent / 1000).toFixed(1)}k` : spent.toFixed(0)}
            </p>
          </div>
          <div className="px-4 py-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Khata</p>
            <p
              className={`font-fraunces text-xl font-bold ${
                balance > 0 ? 'text-crimson' : balance < 0 ? 'text-forest' : 'text-ink-soft'
              }`}
            >
              {balance === 0
                ? '—'
                : `Rs. ${Math.abs(balance).toFixed(0)}`}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="p-5 flex gap-3">
          <button
            onClick={onOpenKhata}
            className="flex-1 bg-saffron text-white rounded-xl px-4 py-2.5 font-semibold hover:bg-saffron-dark transition-colors text-sm flex items-center justify-center gap-2"
          >
            <Wallet size={15} />
            Manage Khata
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-paper-dark text-ink rounded-xl px-4 py-2.5 font-semibold hover:bg-border transition-colors text-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Customer Row ─────────────────────────────────────────────────────────────

interface CustomerRowProps {
  customer: Customer;
  onViewDetail: () => void;
  onOpenKhata: (tab: 'charge' | 'payment') => void;
}

function CustomerRow({ customer, onViewDetail, onOpenKhata }: CustomerRowProps) {
  const balance = Number(customer.khata_balance);
  const spent = Number(customer.total_spent);
  const initials = (customer.name || customer.phone).charAt(0).toUpperCase();

  return (
    <div className="bg-paper rounded-2xl border border-border shadow-card p-4 hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="w-9 h-9 rounded-full bg-saffron/10 flex items-center justify-center flex-shrink-0">
          <span className="font-fraunces text-saffron font-bold text-base">{initials}</span>
        </div>

        {/* Identity */}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-ink text-sm leading-tight truncate">
            {customer.name || 'Guest'}
          </p>
          <p className="text-ink-soft text-xs truncate">{customer.phone}</p>
          {customer.email && (
            <p className="text-ink-soft/70 text-xs truncate">{customer.email}</p>
          )}
        </div>

        {/* Stats */}
        <div className="hidden sm:flex items-center gap-4 mx-2">
          {/* Visits badge */}
          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Visits</p>
            <span className="inline-flex items-center justify-center bg-paper-dark text-ink text-xs font-semibold rounded-lg px-2 py-0.5 mt-0.5">
              {customer.total_visits}
            </span>
          </div>

          {/* Spent */}
          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Spent</p>
            <p className="font-fraunces text-sm font-bold text-saffron mt-0.5">
              Rs. {spent >= 1000 ? `${(spent / 1000).toFixed(1)}k` : spent.toFixed(0)}
            </p>
          </div>

          {/* Khata */}
          <div className="text-center min-w-[64px]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Khata</p>
            {balance === 0 ? (
              <p className="text-xs text-ink-soft mt-0.5">None</p>
            ) : (
              <p
                className={`font-fraunces text-sm font-bold mt-0.5 ${
                  balance > 0 ? 'text-crimson' : 'text-forest'
                }`}
              >
                Rs. {Math.abs(balance).toFixed(0)}
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onViewDetail}
            title="View details"
            className="p-2 rounded-xl text-ink-soft hover:bg-saffron/10 hover:text-saffron transition-colors"
          >
            <Eye size={16} />
          </button>
          <button
            onClick={() => onOpenKhata('charge')}
            title="Add charge"
            className="p-2 rounded-xl text-ink-soft hover:bg-saffron/10 hover:text-saffron transition-colors"
          >
            <PlusCircle size={16} />
          </button>
          <button
            onClick={() => onOpenKhata('payment')}
            title="Record payment"
            className="p-2 rounded-xl text-ink-soft hover:bg-forest/10 hover:text-forest transition-colors"
          >
            <CreditCard size={16} />
          </button>
        </div>
      </div>

      {/* Mobile stats row */}
      <div className="sm:hidden flex items-center gap-4 mt-3 pt-3 border-t border-border">
        <div className="flex items-center gap-1.5 text-xs text-ink-soft">
          <TrendingUp size={13} />
          <span className="font-semibold text-ink">{customer.total_visits}</span> visits
        </div>
        <div className="flex items-center gap-1.5 text-xs text-ink-soft">
          <Wallet size={13} />
          <span className="font-fraunces font-bold text-saffron">
            Rs. {spent >= 1000 ? `${(spent / 1000).toFixed(1)}k` : spent.toFixed(0)}
          </span>
        </div>
        {balance !== 0 && (
          <div className={`flex items-center gap-1 text-xs font-semibold ml-auto ${balance > 0 ? 'text-crimson' : 'text-forest'}`}>
            <span>{balance > 0 ? 'Owes' : 'Credit'}</span>
            <span>Rs. {Math.abs(balance).toFixed(0)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type ModalState =
  | { type: 'none' }
  | { type: 'detail'; customer: Customer }
  | { type: 'khata'; customer: Customer; tab: 'charge' | 'payment' };

function CustomersContent() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalState>({ type: 'none' });

  useEffect(() => {
    listCustomers()
      .then(setCustomers)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const totalVisits = customers.reduce((sum, c) => sum + c.total_visits, 0);
  const totalSpent = customers.reduce((sum, c) => sum + Number(c.total_spent || 0), 0);
  const totalKhata = customers.reduce((sum, c) => sum + Number(c.khata_balance || 0), 0);

  return (
    <>
      <div className="min-h-screen bg-paper pb-24">
        {/* Page header */}
        <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-fraunces text-2xl font-bold text-ink">Customers</h1>
            {!loading && (
              <span className="inline-flex items-center gap-1.5 bg-saffron/10 text-saffron text-xs font-bold px-2.5 py-1 rounded-full">
                <Users size={12} />
                {customers.length} {customers.length === 1 ? 'customer' : 'customers'}
              </span>
            )}
          </div>
          <p className="text-ink-soft text-sm mt-1">
            Insights into your customer base and their behavior.
          </p>
        </div>

        <div className="px-5 md:px-8 pt-6 max-w-5xl mx-auto">
          {/* KPI cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-paper rounded-2xl border border-border p-5 shadow-card flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-saffron/10 flex items-center justify-center flex-shrink-0">
                <Users size={20} className="text-saffron" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Total Customers</p>
                <p className="font-fraunces text-2xl font-bold text-ink mt-0.5">
                  {loading ? '—' : customers.length}
                </p>
              </div>
            </div>

            <div className="bg-paper rounded-2xl border border-border p-5 shadow-card flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-forest/10 flex items-center justify-center flex-shrink-0">
                <TrendingUp size={20} className="text-forest" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Total Visits</p>
                <p className="font-fraunces text-2xl font-bold text-ink mt-0.5">
                  {loading ? '—' : totalVisits.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="bg-paper rounded-2xl border border-border p-5 shadow-card flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-turmeric/10 flex items-center justify-center flex-shrink-0">
                <Wallet size={20} className="text-turmeric" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Lifetime Value</p>
                <p className="font-fraunces text-2xl font-bold text-ink mt-0.5">
                  {loading ? '—' : `Rs. ${totalSpent >= 1000 ? `${(totalSpent / 1000).toFixed(1)}k` : totalSpent.toFixed(0)}`}
                </p>
              </div>
            </div>
          </div>

          {/* Khata summary banner (only if any outstanding balance) */}
          {!loading && totalKhata !== 0 && (
            <div
              className={`rounded-2xl border px-5 py-3.5 mb-5 flex items-center gap-3 ${
                totalKhata > 0
                  ? 'bg-crimson/5 border-crimson/20'
                  : 'bg-forest/5 border-forest/20'
              }`}
            >
              <Wallet size={16} className={totalKhata > 0 ? 'text-crimson' : 'text-forest'} />
              <p className="text-sm font-semibold text-ink">
                Outstanding Khata:{' '}
                <span className={totalKhata > 0 ? 'text-crimson' : 'text-forest'}>
                  Rs. {Math.abs(totalKhata).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>{' '}
                {totalKhata > 0 ? 'owed to you' : 'credit balance'}
              </p>
            </div>
          )}

          {/* Section label */}
          {!loading && customers.length > 0 && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-3">
              Customer Directory
            </p>
          )}

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={28} className="animate-spin text-saffron" />
            </div>
          )}

          {/* Empty state */}
          {!loading && customers.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 rounded-2xl bg-saffron/10 flex items-center justify-center mb-4">
                <Users size={32} className="text-saffron" />
              </div>
              <h3 className="font-fraunces text-lg font-bold text-ink mb-1">No customers yet</h3>
              <p className="text-ink-soft text-sm max-w-xs">
                Customers are automatically tracked when they scan your cafe&apos;s QR code.
              </p>
            </div>
          )}

          {/* Customer list */}
          {!loading && customers.length > 0 && (
            <div className="space-y-3">
              {customers.map((c) => (
                <CustomerRow
                  key={c.id}
                  customer={c}
                  onViewDetail={() => setModal({ type: 'detail', customer: c })}
                  onOpenKhata={(tab) => setModal({ type: 'khata', customer: c, tab })}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detail sheet */}
      {modal.type === 'detail' && (
        <DetailSheet
          customer={modal.customer}
          onClose={() => setModal({ type: 'none' })}
          onOpenKhata={() =>
            setModal({ type: 'khata', customer: modal.customer, tab: 'charge' })
          }
        />
      )}

      {/* Khata modal */}
      {modal.type === 'khata' && (
        <KhataModal
          customer={modal.customer}
          onClose={() => setModal({ type: 'none' })}
        />
      )}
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
