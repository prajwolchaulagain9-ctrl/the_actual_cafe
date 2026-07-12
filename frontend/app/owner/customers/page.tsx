'use client';



import { useEffect, useMemo, useState } from 'react';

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

  Save,

  Clock3,

  NotebookPen,

  Search,

  Download,

  SlidersHorizontal,

  AlertTriangle,

  Crown,

} from 'lucide-react';

import {

  LineChart,

  Line,

  ResponsiveContainer,

} from 'recharts';

import { downloadTextFile } from '@/lib/export';

import {

  addCustomerCharge,

  getCustomerCrm,

  listCustomers,

  recordCustomerPayment,

  updateCustomerNote,

  type Customer,

  type CustomerCrm,

} from '@/lib/services/customerService';

import FeatureGate from '@/components/shared/FeatureGate';

import { Toast, type ToastType } from '@/components/shared';



function money(value: number | string) {

  return Number(value || 0);

}



function formatMoney(value: number | string) {

  return `Rs. ${money(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

}



type CustomerSegment = 'vip' | 'regular' | 'at-risk';

function getSegment(c: Customer): CustomerSegment {
  const spent = money(c.total_spent);
  const ageDays = (Date.now() - new Date(c.created_at).getTime()) / 86400000;
  if (spent > 5000 || c.total_visits > 20) return 'vip';
  if (ageDays > 30 && c.total_visits <= 2) return 'at-risk';
  return 'regular';
}

const SEGMENT_LABEL: Record<CustomerSegment, string> = {
  vip: 'VIP',
  regular: 'Regular',
  'at-risk': 'At Risk',
};

const SEGMENT_CLS: Record<CustomerSegment, string> = {
  vip: 'bg-saffron/10 text-saffron',
  regular: 'bg-forest/10 text-forest',
  'at-risk': 'bg-crimson/10 text-crimson',
};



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

    if (!numericAmount || Number.isNaN(numericAmount) || numericAmount <= 0 || submitting) return;

    setSubmitting(true);

    setError(null);

    try {

      const crm = tab === 'charge'

        ? await addCustomerCharge(customer.id, numericAmount, note.trim() || undefined)

        : await recordCustomerPayment(customer.id, numericAmount, note.trim() || undefined);

      onSaved(crm);

      onClose();

    } catch {

      setError('Could not save khata transaction. Please try again.');

    } finally {

      setSubmitting(false);

    }

  }



  return (

    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-overlay backdrop-blur-sm">

      <div className="w-full sm:max-w-md bg-paper rounded-t-3xl sm:rounded-2xl border border-border shadow-elevated animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 duration-200">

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

          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-paper-dark text-ink-soft transition-colors">

            <X size={18} />

          </button>

        </div>



        <div className="px-5 py-4 bg-paper border-b border-border">

          <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Current Khata Balance</p>

          <p className={`font-fraunces text-2xl font-bold ${balance > 0 ? 'text-crimson' : balance < 0 ? 'text-forest' : 'text-ink-soft'}`}>

            {formatMoney(Math.abs(balance))}

          </p>

        </div>



        <div className="flex gap-1 p-4 border-b border-border bg-paper">

          <button

            onClick={() => setTab('charge')}

            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold transition-colors ${tab === 'charge' ? 'bg-saffron text-white' : 'text-ink-soft hover:bg-paper-dark'}`}

          >

            <PlusCircle size={15} /> Add Charge

          </button>

          <button

            onClick={() => setTab('payment')}

            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold transition-colors ${tab === 'payment' ? 'bg-forest text-white' : 'text-ink-soft hover:bg-paper-dark'}`}

          >

            <CreditCard size={15} /> Record Payment

          </button>

        </div>



        <form onSubmit={handleSubmit} className="p-5 space-y-4">

          <div>

            <label className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 block mb-1.5">Amount (Rs.)</label>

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

            <label className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 block mb-1.5">Note (optional)</label>

            <input

              type="text"

              value={note}

              onChange={(e) => setNote(e.target.value)}

              placeholder={tab === 'charge' ? 'e.g. Tuesday lunch' : 'e.g. Cash received'}

              className="w-full h-11 px-3 rounded-xl border border-border outline-none focus:border-saffron bg-paper text-ink text-sm transition-colors"

            />

          </div>

          {error && <p className="text-sm text-crimson">{error}</p>}

          <div className="flex gap-3 pt-1">

            <button type="button" onClick={onClose} className="flex-1 bg-paper-dark text-ink rounded-xl px-4 py-2.5 font-semibold hover:bg-border transition-colors text-sm">Cancel</button>

            <button

              type="submit"

              disabled={submitting}

              className={`flex-1 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold text-white text-sm transition-colors ${tab === 'charge' ? 'bg-saffron hover:bg-saffron-dark' : 'bg-forest hover:bg-forest/90'} disabled:opacity-60`}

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



interface DetailSheetProps {

  customer: Customer;

  onClose: () => void;

  onOpenKhata: (tab: 'charge' | 'payment') => void;

  onCustomerUpdated: (customer: Customer) => void;

}



function DetailSheet({ customer, onClose, onOpenKhata, onCustomerUpdated }: DetailSheetProps) {

  const [crm, setCrm] = useState<CustomerCrm | null>(null);

  const [loading, setLoading] = useState(true);

  const [note, setNote] = useState('');

  const [savingNote, setSavingNote] = useState(false);



  useEffect(() => {

    let cancelled = false;

    setLoading(true);

    getCustomerCrm(customer.id)

      .then((data) => {

        if (cancelled) return;

        setCrm(data);

        setNote(data.note || '');

      })

      .finally(() => {

        if (!cancelled) setLoading(false);

      });

    return () => {

      cancelled = true;

    };

  }, [customer.id]);



  const current = crm?.customer ?? customer;

  const balance = money(current.khata_balance);

  const spent = money(current.total_spent);



  const saveNote = async () => {

    if (savingNote) return;

    setSavingNote(true);

    try {

      const updated = await updateCustomerNote(customer.id, note);

      setCrm(updated);

      onCustomerUpdated(updated.customer);

    } finally {

      setSavingNote(false);

    }

  };



  return (

    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-overlay backdrop-blur-sm">

      <div className="w-full sm:max-w-2xl bg-paper rounded-t-3xl sm:rounded-2xl border border-border shadow-elevated animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 duration-200 max-h-[92vh] overflow-y-auto">

        <div className="flex items-start justify-between p-5 border-b border-border sticky top-0 bg-paper z-10">

          <div className="flex items-center gap-3">

            <div className="w-12 h-12 rounded-full bg-saffron/10 flex items-center justify-center">

              <span className="font-fraunces text-saffron font-bold text-xl">{(current.name || current.phone).charAt(0).toUpperCase()}</span>

            </div>

            <div>

              <p className="font-fraunces text-lg font-bold text-ink leading-tight">{current.name || 'Guest'}</p>

              <p className="text-xs text-ink-soft">Customer since {new Date(current.created_at).toLocaleDateString('en-NP', { year: 'numeric', month: 'short' })}</p>

            </div>

          </div>

          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-paper-dark text-ink-soft transition-colors">

            <X size={18} />

          </button>

        </div>



        {loading ? (

          <div className="py-20 flex items-center justify-center">

            <Loader2 size={24} className="animate-spin text-saffron" />

          </div>

        ) : (

          <div className="p-5 space-y-5">

            <div className="px-1 py-1 border-b border-border space-y-2">

              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Contact</p>

              <div className="flex items-center gap-2 text-sm text-ink"><Phone size={14} className="text-ink-soft" />{current.phone}</div>

              {current.email && <div className="flex items-center gap-2 text-sm text-ink"><Mail size={14} className="text-ink-soft" />{current.email}</div>}

            </div>



            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">

              <div className="rounded-2xl bg-paper-dark p-4">

                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Visits</p>

                <p className="font-fraunces text-xl font-bold text-ink">{current.total_visits}</p>

              </div>

              <div className="rounded-2xl bg-paper-dark p-4">

                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Spent</p>

                <p className="font-fraunces text-xl font-bold text-saffron">{formatMoney(spent)}</p>

              </div>

              <div className="rounded-2xl bg-paper-dark p-4">

                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Khata</p>

                <p className={`font-fraunces text-xl font-bold ${balance > 0 ? 'text-crimson' : balance < 0 ? 'text-forest' : 'text-ink-soft'}`}>{formatMoney(balance)}</p>

              </div>

              <div className="rounded-2xl bg-paper-dark p-4">

                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-1">Avg Order</p>

                <p className="font-fraunces text-xl font-bold text-ink">{formatMoney(crm?.average_order_value || 0)}</p>

              </div>

            </div>

            {crm && crm.recent_orders.length >= 2 && (

              <div className="rounded-2xl border border-border p-4">

                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-3">Spending trend</p>

                <ResponsiveContainer width="100%" height={56}>

                  <LineChart data={[...crm.recent_orders].reverse().map((o) => ({ total: money(o.grand_total) }))}>

                    <Line type="monotone" dataKey="total" stroke="#F59E0B" strokeWidth={2} dot={false} />

                  </LineChart>

                </ResponsiveContainer>

              </div>

            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

              <div className="rounded-2xl border border-border p-4">

                <div className="flex items-center justify-between gap-2 mb-3">

                  <div>

                    <p className="text-sm font-bold text-ink flex items-center gap-2"><NotebookPen size={15} className="text-saffron" /> CRM Notes</p>

                    {crm?.note_updated_at && <p className="text-xs text-ink-soft mt-1">Saved {new Date(crm.note_updated_at).toLocaleString()} {crm.note_updated_by ? `by ${crm.note_updated_by}` : ''}</p>}

                  </div>

                </div>

                <textarea

                  value={note}

                  onChange={(e) => setNote(e.target.value)}

                  className="w-full min-h-32 rounded-xl border border-border p-3 text-sm outline-none focus:border-saffron"

                  placeholder="Add visit notes, preferences, or follow-up context..."

                />

                <button onClick={saveNote} disabled={savingNote} className="mt-3 h-10 px-4 rounded-xl bg-saffron text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60">

                  {savingNote ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}

                  Save note

                </button>

              </div>



              <div className="rounded-2xl border border-border p-4">

                <div className="flex items-center justify-between gap-2 mb-3">

                  <div>

                    <p className="text-sm font-bold text-ink flex items-center gap-2"><Clock3 size={15} className="text-forest" /> Visit cadence</p>

                    <p className="text-xs text-ink-soft mt-1">Operational activity tied to this customer.</p>

                  </div>

                </div>

                <div className="space-y-2 text-sm text-ink">

                  <div className="flex items-center justify-between rounded-xl bg-paper-dark px-3 py-2.5">

                    <span className="text-ink-soft">Last visit</span>

                    <span className="font-semibold">{crm?.last_visit_at ? new Date(crm.last_visit_at).toLocaleString() : 'No completed orders yet'}</span>

                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-paper-dark px-3 py-2.5">

                    <span className="text-ink-soft">Visit frequency</span>

                    <span className="font-semibold">{crm?.visit_frequency_days ? `${Number(crm.visit_frequency_days).toFixed(1)} days` : 'Insufficient history'}</span>

                  </div>

                </div>

              </div>

            </div>



            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

              <div className="rounded-2xl border border-border p-4">

                <div className="flex items-center justify-between gap-2 mb-3">

                  <p className="text-sm font-bold text-ink">Recent orders</p>

                  <span className="text-xs text-ink-soft">{crm?.recent_orders.length || 0} shown</span>

                </div>

                <div className="space-y-2">

                  {crm?.recent_orders.length ? crm.recent_orders.map((order) => (

                    <div key={order.id} className="rounded-xl bg-paper-dark px-3 py-3">

                      <div className="flex items-center justify-between gap-3">

                        <div>

                          <p className="font-semibold text-ink">#{order.id.slice(0, 8).toUpperCase()}</p>

                          <p className="text-xs text-ink-soft mt-1">{new Date(order.created_at).toLocaleString()} · {order.item_count} items</p>

                        </div>

                        <div className="text-right">

                          <p className="font-semibold text-ink">{formatMoney(order.grand_total)}</p>

                          <p className="text-xs capitalize text-ink-soft">{order.status}</p>

                        </div>

                      </div>

                    </div>

                  )) : <p className="text-sm text-ink-soft">No orders recorded yet.</p>}

                </div>

              </div>



              <div className="rounded-2xl border border-border p-4">

                <div className="flex items-center justify-between gap-2 mb-3">

                  <p className="text-sm font-bold text-ink">Khata history</p>

                  <div className="flex gap-2">

                    <button onClick={() => onOpenKhata('charge')} className="h-9 px-3 rounded-xl bg-saffron text-white text-xs font-bold">Add charge</button>

                    <button onClick={() => onOpenKhata('payment')} className="h-9 px-3 rounded-xl bg-forest text-white text-xs font-bold">Record payment</button>

                  </div>

                </div>

                <div className="space-y-2">

                  {crm?.khata_transactions.length ? crm.khata_transactions.map((tx) => (

                    <div key={tx.id} className="rounded-xl bg-paper-dark px-3 py-3 flex items-center justify-between gap-3">

                      <div>

                        <p className="font-semibold capitalize text-ink">{tx.type}</p>

                        <p className="text-xs text-ink-soft mt-1">{tx.description || 'No note'} · {new Date(tx.created_at).toLocaleString()}</p>

                        {tx.staff_name && <p className="text-xs text-ink-soft">Handled by {tx.staff_name}</p>}

                      </div>

                      <p className={`font-bold ${tx.type === 'payment' ? 'text-forest' : 'text-crimson'}`}>{formatMoney(tx.amount)}</p>

                    </div>

                  )) : <p className="text-sm text-ink-soft">No khata activity yet.</p>}

                </div>

              </div>

            </div>



            <div className="flex gap-3 pt-1">

              <button onClick={() => onOpenKhata('charge')} className="flex-1 bg-saffron text-white rounded-xl px-4 py-2.5 font-semibold hover:bg-saffron-dark transition-colors text-sm flex items-center justify-center gap-2">

                <Wallet size={15} /> Manage Khata

              </button>

              <button onClick={onClose} className="flex-1 bg-paper-dark text-ink rounded-xl px-4 py-2.5 font-semibold hover:bg-border transition-colors text-sm">Close</button>

            </div>

          </div>

        )}

      </div>

    </div>

  );

}



interface CustomerRowProps {

  customer: Customer;

  segment: CustomerSegment;

  onViewDetail: () => void;

  onOpenKhata: (tab: 'charge' | 'payment') => void;

}



function CustomerRow({ customer, segment, onViewDetail, onOpenKhata }: CustomerRowProps) {

  const balance = money(customer.khata_balance);

  const spent = money(customer.total_spent);

  const initials = (customer.name || customer.phone).charAt(0).toUpperCase();



  return (

    <div className="bg-paper rounded-2xl border border-border shadow-card p-4 hover:-translate-y-0.5 hover:shadow-elevated transition-all duration-200">

      <div className="flex items-center gap-3">

        <div className="w-9 h-9 rounded-full bg-saffron/10 flex items-center justify-center flex-shrink-0">

          <span className="font-fraunces text-saffron font-bold text-base">{initials}</span>

        </div>

        <div className="flex-1 min-w-0">

          <div className="flex items-center gap-1.5 flex-wrap">

            <p className="font-semibold text-ink text-sm leading-tight truncate">{customer.name || 'Guest'}</p>

            <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wide flex-shrink-0 ${SEGMENT_CLS[segment]}`}>

              {segment === 'vip' && <Crown size={8} />}

              {SEGMENT_LABEL[segment]}

            </span>

          </div>

          <p className="text-ink-soft text-xs truncate">{customer.phone}</p>

          {customer.email && <p className="text-ink-soft/70 text-xs truncate">{customer.email}</p>}

        </div>

        <div className="hidden sm:flex items-center gap-4 mx-2">

          <div className="text-center">

            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Visits</p>

            <span className="inline-flex items-center justify-center bg-paper-dark text-ink text-xs font-semibold rounded-lg px-2 py-0.5 mt-0.5">{customer.total_visits}</span>

          </div>

          <div className="text-center">

            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Spent</p>

            <p className="font-fraunces text-sm font-bold text-saffron mt-0.5">Rs. {spent >= 1000 ? `${(spent / 1000).toFixed(1)}k` : spent.toFixed(0)}</p>

          </div>

          <div className="text-center min-w-[64px]">

            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Khata</p>

            {balance === 0 ? <p className="text-xs text-ink-soft mt-0.5">None</p> : <p className={`font-fraunces text-sm font-bold mt-0.5 ${balance > 0 ? 'text-crimson' : 'text-forest'}`}>Rs. {Math.abs(balance).toFixed(0)}</p>}

          </div>

        </div>

        <div className="flex items-center gap-1.5">

          <button onClick={onViewDetail} title="View details" className="p-2 rounded-xl text-ink-soft hover:bg-saffron/10 hover:text-saffron transition-colors"><Eye size={16} /></button>

          <button onClick={() => onOpenKhata('charge')} title="Add charge" className="p-2 rounded-xl text-ink-soft hover:bg-saffron/10 hover:text-saffron transition-colors"><PlusCircle size={16} /></button>

          <button onClick={() => onOpenKhata('payment')} title="Record payment" className="p-2 rounded-xl text-ink-soft hover:bg-forest/10 hover:text-forest transition-colors"><CreditCard size={16} /></button>

        </div>

      </div>



      <div className="sm:hidden flex items-center gap-4 mt-3 pt-3 border-t border-border">

        <div className="flex items-center gap-1.5 text-xs text-ink-soft"><TrendingUp size={13} /><span className="font-semibold text-ink">{customer.total_visits}</span> visits</div>

        <div className="flex items-center gap-1.5 text-xs text-ink-soft"><Wallet size={13} /><span className="font-fraunces font-bold text-saffron">Rs. {spent >= 1000 ? `${(spent / 1000).toFixed(1)}k` : spent.toFixed(0)}</span></div>

        {balance !== 0 && <div className={`flex items-center gap-1 text-xs font-semibold ml-auto ${balance > 0 ? 'text-crimson' : 'text-forest'}`}><span>{balance > 0 ? 'Owes' : 'Credit'}</span><span>Rs. {Math.abs(balance).toFixed(0)}</span></div>}

      </div>

    </div>

  );

}



type ModalState =

  | { type: 'none' }

  | { type: 'detail'; customer: Customer }

  | { type: 'khata'; customer: Customer; tab: 'charge' | 'payment' };



function CustomersContent() {

  const [customers, setCustomers] = useState<Customer[]>([]);

  const [loading, setLoading] = useState(true);

  const [modal, setModal] = useState<ModalState>({ type: 'none' });

  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);

  const [search, setSearch] = useState('');

  const [sortBy, setSortBy] = useState<'spent' | 'visits' | 'khata' | 'newest'>('newest');

  const [segmentFilter, setSegmentFilter] = useState<CustomerSegment | 'all'>('all');



  useEffect(() => {

    listCustomers()

      .then(setCustomers)

      .catch(() => setToast({ msg: 'Could not load customers.', type: 'error' }))

      .finally(() => setLoading(false));

  }, []);



  const updateCustomer = (nextCustomer: Customer) => {

    setCustomers((current) => current.map((row) => row.id === nextCustomer.id ? nextCustomer : row));

  };



  const handleCrmSaved = (crm: CustomerCrm) => {

    updateCustomer(crm.customer);

    setToast({ msg: 'Customer record updated.', type: 'success' });

  };

  const handleExportCsv = () => {
    const header = 'Name,Phone,Email,Visits,Total Spent,Khata Balance,Segment';
    const rows = filteredCustomers.map((c) =>
      [
        (c.name ?? '').replace(/,/g, ' '),
        c.phone,
        (c.email ?? '').replace(/,/g, ' '),
        c.total_visits,
        money(c.total_spent).toFixed(2),
        money(c.khata_balance).toFixed(2),
        getSegment(c),
      ].join(','),
    );
    downloadTextFile('customers.csv', [header, ...rows].join('\n'), 'text/csv');
  };



  const totalVisits = customers.reduce((sum, c) => sum + c.total_visits, 0);

  const totalSpent = customers.reduce((sum, c) => sum + money(c.total_spent || 0), 0);

  const totalKhata = customers.reduce((sum, c) => sum + money(c.khata_balance || 0), 0);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = q
      ? customers.filter((c) => (c.name ?? '').toLowerCase().includes(q) || c.phone.includes(q))
      : customers;
    if (segmentFilter !== 'all') list = list.filter((c) => getSegment(c) === segmentFilter);
    return [...list].sort((a, b) => {
      if (sortBy === 'spent') return money(b.total_spent) - money(a.total_spent);
      if (sortBy === 'visits') return b.total_visits - a.total_visits;
      if (sortBy === 'khata') return money(b.khata_balance) - money(a.khata_balance);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [customers, search, sortBy, segmentFilter]);

  const atRiskCustomers = useMemo(
    () => customers.filter((c) => {
      const ageDays = (Date.now() - new Date(c.created_at).getTime()) / 86400000;
      return ageDays > 30 && c.total_visits <= 2;
    }),
    [customers],
  );



  return (

    <>

      <div className="min-h-screen bg-paper pb-24">

        <div className="px-5 md:px-8 pt-7 pb-5 border-b border-border bg-paper">

          <div className="flex items-center gap-3 flex-wrap">

            <h1 className="font-fraunces text-2xl font-bold text-ink">Customers</h1>

            {!loading && <span className="inline-flex items-center gap-1.5 bg-saffron/10 text-saffron text-xs font-bold px-2.5 py-1 rounded-full"><Users size={12} />{customers.length} {customers.length === 1 ? 'customer' : 'customers'}</span>}

            {!loading && customers.length > 0 && (

              <button onClick={handleExportCsv} className="ml-auto h-9 px-3 rounded-xl border border-border text-xs font-bold text-ink-soft hover:bg-paper-dark transition-colors flex items-center gap-1.5">

                <Download size={13} /> Export CSV

              </button>

            )}

          </div>

          <p className="text-ink-soft text-sm mt-1">Visit frequency, khata, spend, and CRM notes in one place.</p>

        </div>



        <div className="px-5 md:px-8 pt-6 max-w-5xl mx-auto">

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">

            <div className="bg-paper rounded-2xl border border-border p-5 shadow-card flex items-center gap-4">

              <div className="w-10 h-10 rounded-xl bg-saffron/10 flex items-center justify-center flex-shrink-0"><Users size={20} className="text-saffron" /></div>

              <div><p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Total Customers</p><p className="font-fraunces text-2xl font-bold text-ink mt-0.5">{loading ? '—' : customers.length}</p></div>

            </div>

            <div className="bg-paper rounded-2xl border border-border p-5 shadow-card flex items-center gap-4">

              <div className="w-10 h-10 rounded-xl bg-forest/10 flex items-center justify-center flex-shrink-0"><TrendingUp size={20} className="text-forest" /></div>

              <div><p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Total Visits</p><p className="font-fraunces text-2xl font-bold text-ink mt-0.5">{loading ? '—' : totalVisits.toLocaleString()}</p></div>

            </div>

            <div className="bg-paper rounded-2xl border border-border p-5 shadow-card flex items-center gap-4">

              <div className="w-10 h-10 rounded-xl bg-turmeric/10 flex items-center justify-center flex-shrink-0"><Wallet size={20} className="text-turmeric" /></div>

              <div><p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60">Lifetime Value</p><p className="font-fraunces text-2xl font-bold text-ink mt-0.5">{loading ? '—' : `Rs. ${totalSpent >= 1000 ? `${(totalSpent / 1000).toFixed(1)}k` : totalSpent.toFixed(0)}`}</p></div>

            </div>

          </div>



          {!loading && totalKhata !== 0 && (

            <div className={`rounded-2xl border px-5 py-3.5 mb-5 flex items-center gap-3 ${totalKhata > 0 ? 'bg-crimson/5 border-crimson/20' : 'bg-forest/5 border-forest/20'}`}>

              <Wallet size={16} className={totalKhata > 0 ? 'text-crimson' : 'text-forest'} />

              <p className="text-sm font-semibold text-ink">Outstanding Khata: <span className={totalKhata > 0 ? 'text-crimson' : 'text-forest'}>{formatMoney(Math.abs(totalKhata))}</span> {totalKhata > 0 ? 'owed to you' : 'credit balance'}</p>

            </div>

          )}



          {!loading && atRiskCustomers.length > 0 && (

            <details className="rounded-2xl border border-crimson/20 bg-crimson/5 mb-5 group">

              <summary className="flex items-center gap-3 px-5 py-3.5 cursor-pointer select-none">

                <AlertTriangle size={16} className="text-crimson flex-shrink-0" />

                <p className="text-sm font-semibold text-ink flex-1"><span className="text-crimson">{atRiskCustomers.length}</span> at-risk customer{atRiskCustomers.length !== 1 ? 's' : ''} — visited rarely or not returned</p>

                <SlidersHorizontal size={14} className="text-ink-soft group-open:rotate-90 transition-transform" />

              </summary>

              <div className="px-5 pb-4 space-y-2">

                {atRiskCustomers.map((c) => (

                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5">

                    <div>

                      <p className="text-sm font-semibold text-ink">{c.name || 'Guest'}</p>

                      <p className="text-xs text-ink-soft">{c.phone} · {c.total_visits} visit{c.total_visits !== 1 ? 's' : ''}</p>

                    </div>

                    <button onClick={() => setModal({ type: 'detail', customer: c })} className="h-8 px-3 rounded-xl border border-border text-xs font-bold hover:bg-paper-dark transition-colors">View</button>

                  </div>

                ))}

              </div>

            </details>

          )}

          {!loading && customers.length > 0 && (

            <>

              <div className="flex items-center gap-2 mb-3 flex-wrap">

                <div className="relative flex-1 min-w-[160px]">

                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />

                  <input

                    type="text"

                    value={search}

                    onChange={(e) => setSearch(e.target.value)}

                    placeholder="Search by name or phone…"

                    className="w-full h-9 pl-8 pr-3 rounded-xl border border-border bg-paper text-sm text-ink outline-none focus:border-saffron transition-colors"

                  />

                </div>

                <select

                  value={sortBy}

                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}

                  className="h-9 px-3 rounded-xl border border-border bg-paper text-sm text-ink-soft outline-none focus:border-saffron transition-colors"

                >

                  <option value="newest">Newest</option>

                  <option value="spent">Top Spenders</option>

                  <option value="visits">Most Visits</option>

                  <option value="khata">Khata Balance</option>

                </select>

              </div>

              <div className="flex items-center gap-1.5 mb-4 flex-wrap">

                {(['all', 'vip', 'regular', 'at-risk'] as const).map((seg) => (

                  <button

                    key={seg}

                    onClick={() => setSegmentFilter(seg)}

                    className={`h-7 px-3 rounded-full text-xs font-bold transition-colors ${segmentFilter === seg ? (seg === 'vip' ? 'bg-saffron text-white' : seg === 'regular' ? 'bg-forest text-white' : seg === 'at-risk' ? 'bg-crimson text-white' : 'bg-ink text-white') : 'border border-border text-ink-soft hover:bg-paper-dark'}`}

                  >

                    {seg === 'all' ? 'All' : SEGMENT_LABEL[seg]}

                  </button>

                ))}

                {(search || segmentFilter !== 'all') && (

                  <span className="text-xs text-ink-soft ml-1">{filteredCustomers.length} result{filteredCustomers.length !== 1 ? 's' : ''}</span>

                )}

              </div>

              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-soft/60 mb-3">Customer Directory</p>

            </>

          )}



          {loading && <div className="flex items-center justify-center py-20"><Loader2 size={28} className="animate-spin text-saffron" /></div>}



          {!loading && customers.length === 0 && (

            <div className="flex flex-col items-center justify-center py-20 text-center">

              <div className="w-16 h-16 rounded-2xl bg-saffron/10 flex items-center justify-center mb-4"><Users size={32} className="text-saffron" /></div>

              <h3 className="font-fraunces text-lg font-bold text-ink mb-1">No customers yet</h3>

              <p className="text-ink-soft text-sm max-w-xs">Customers are automatically tracked when they scan your cafe&apos;s QR code.</p>

            </div>

          )}

          {!loading && customers.length > 0 && filteredCustomers.length === 0 && (

            <div className="flex flex-col items-center justify-center py-14 text-center">

              <Search size={32} className="text-ink-soft/40 mb-3" />

              <p className="text-sm text-ink-soft">No customers match your search.</p>

            </div>

          )}

          {!loading && filteredCustomers.length > 0 && (

            <div className="space-y-3">

              {filteredCustomers.map((c) => (

                <CustomerRow

                  key={c.id}

                  customer={c}

                  segment={getSegment(c)}

                  onViewDetail={() => setModal({ type: 'detail', customer: c })}

                  onOpenKhata={(tab) => setModal({ type: 'khata', customer: c, tab })}

                />

              ))}

            </div>

          )}

        </div>

      </div>



      {modal.type === 'detail' && <DetailSheet customer={modal.customer} onClose={() => setModal({ type: 'none' })} onOpenKhata={(tab) => setModal({ type: 'khata', customer: modal.customer, tab })} onCustomerUpdated={updateCustomer} />}

      {modal.type === 'khata' && <KhataModal customer={modal.customer} initialTab={modal.tab} onClose={() => setModal({ type: 'none' })} onSaved={handleCrmSaved} />}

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

