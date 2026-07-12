'use client';


import { useCallback, useEffect, useState, type ElementType } from 'react';
import { Loader2, Plus, ReceiptText, RefreshCw, Trash2, TrendingUp, Wallet, BadgeDollarSign, PieChart as PieChartIcon } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { PriceTag, Toast, ConfirmSheet, type ToastType } from '@/components/shared';
import FeatureGate from '@/components/shared/FeatureGate';
import { createExpense, deleteExpense, getExpenseSummary, listExpenses, type ExpenseCategory, type ExpenseRecord, type ExpenseSummary } from '@/lib/services/expenseService';

const CATEGORY_OPTIONS: { value: ExpenseCategory; label: string }[] = [
  { value: 'ingredients', label: 'Ingredients' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'rent', label: 'Rent' },
  { value: 'salaries', label: 'Salaries' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'repairs', label: 'Repairs' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'miscellaneous', label: 'Miscellaneous' },
];

function money(value: string | number | null | undefined): number {
  return Number(value ?? 0);
}

function Stat({ label, value, icon: Icon, hint }: { label: string; value: string | number; icon: ElementType; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-paper p-4 shadow-card">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-saffron/10 flex items-center justify-center shrink-0">
          <Icon size={18} className="text-saffron" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60">{label}</p>
          <div className="mt-1">
            {typeof value === 'number' ? <PriceTag amount={value} className="text-xl font-bold text-ink" /> : <p className="text-xl font-bold text-ink">{value}</p>}
          </div>
          {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

function ExpensesContent() {
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ExpenseRecord | null>(null);
  const notify = (msg: string, type: ToastType) => setToast({ msg, type });
  const [form, setForm] = useState({
    category: 'ingredients' as ExpenseCategory,
    amount: '',
    description: '',
    vendor_name: '',
    payment_method: '',
    expense_date: new Date().toISOString().slice(0, 10),
  });

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const [summaryData, expenseRows] = await Promise.all([getExpenseSummary(), listExpenses()]);
      setSummary(summaryData);
      setExpenses(expenseRows);
    } catch {
      notify('Could not load expenses. Please try again.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      notify('Please enter a valid amount.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await createExpense({
        category: form.category,
        amount: form.amount,
        description: form.description || undefined,
        vendor_name: form.vendor_name || undefined,
        payment_method: form.payment_method || undefined,
        expense_date: new Date(`${form.expense_date}T12:00:00`).toISOString(),
      });
      setForm({
        category: 'ingredients',
        amount: '',
        description: '',
        vendor_name: '',
        payment_method: '',
        expense_date: new Date().toISOString().slice(0, 10),
      });
      notify('Expense recorded.', 'success');
      await load(true);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      notify(detail || 'Could not save expense. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = (expense: ExpenseRecord) => setPendingDelete(expense);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const expense = pendingDelete;
    setPendingDelete(null);
    try {
      await deleteExpense(expense.id);
      notify('Expense deleted.', 'success');
      await load(true);
    } catch {
      notify('Could not delete expense. Please try again.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-ink-soft gap-2">
        <Loader2 size={20} className="animate-spin text-saffron" /> Loading expenses…
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full pb-20 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-ink font-fraunces">Expenses</h1>
          <p className="mt-1 text-sm text-ink-soft">Track branch expenses against paid-order income.</p>
        </div>
        <button onClick={() => load(true)} disabled={refreshing} className="h-10 px-3 rounded-xl border border-border text-sm font-semibold text-ink flex items-center gap-2 hover:bg-paper-dark transition-colors disabled:opacity-60">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Stat label="Income" value={money(summary?.income)} icon={Wallet} hint="Paid orders in this branch" />
        <Stat label="Expenses" value={money(summary?.expenses)} icon={BadgeDollarSign} hint="Manual expense entries" />
        <Stat label="Net Profit" value={money(summary?.net_profit)} icon={TrendingUp} hint="Income minus expenses" />
        <Stat label="Entries" value={summary?.expense_count ?? 0} icon={ReceiptText} hint="Expense rows logged" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6">
        <section className="rounded-2xl border border-border bg-paper shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="text-base font-bold text-ink flex items-center gap-2"><Plus size={16} className="text-saffron" /> Add Expense</h2>
            <p className="text-xs text-ink-soft mt-0.5">Enter the cost once. Income stays system-generated from orders.</p>
          </div>
          <form onSubmit={submit} className="p-5 space-y-4">
            <label className="block">
              <span className="text-xs font-semibold text-ink-soft uppercase tracking-widest">Category</span>
              <select value={form.category} onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value as ExpenseCategory }))} className="mt-1 h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron">
                {CATEGORY_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-ink-soft uppercase tracking-widest">Amount</span>
              <input type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))} className="mt-1 h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" placeholder="0.00" required />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-ink-soft uppercase tracking-widest">Description</span>
              <textarea value={form.description} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} rows={3} className="mt-1 w-full rounded-xl border border-border bg-paper px-3 py-2 text-sm outline-none focus:border-saffron resize-none" placeholder="What was purchased or paid for?" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-ink-soft uppercase tracking-widest">Vendor</span>
                <input value={form.vendor_name} onChange={(e) => setForm((prev) => ({ ...prev, vendor_name: e.target.value }))} className="mt-1 h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" placeholder="Supplier name" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-ink-soft uppercase tracking-widest">Payment Method</span>
                <input value={form.payment_method} onChange={(e) => setForm((prev) => ({ ...prev, payment_method: e.target.value }))} className="mt-1 h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" placeholder="Cash, bank, card" />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-semibold text-ink-soft uppercase tracking-widest">Date</span>
              <input type="date" value={form.expense_date} onChange={(e) => setForm((prev) => ({ ...prev, expense_date: e.target.value }))} className="mt-1 h-11 w-full rounded-xl border border-border bg-paper px-3 text-sm outline-none focus:border-saffron" />
            </label>
            <button type="submit" disabled={saving} className="h-11 w-full rounded-xl bg-saffron text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-saffron-dark transition-colors disabled:opacity-60">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              {saving ? 'Saving...' : 'Save expense'}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-border bg-paper shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="text-base font-bold text-ink flex items-center gap-2"><ReceiptText size={16} className="text-saffron" /> Expense Log</h2>
            <p className="text-xs text-ink-soft mt-0.5">Most recent entries first.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-paper-dark text-ink-soft">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">Date</th>
                  <th className="text-left font-semibold px-4 py-3">Category</th>
                  <th className="text-left font-semibold px-4 py-3">Details</th>
                  <th className="text-right font-semibold px-4 py-3">Amount</th>
                  <th className="text-right font-semibold px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {expenses.map((item) => (
                  <tr key={item.id} className="hover:bg-paper-dark/40">
                    <td className="px-4 py-3 whitespace-nowrap text-ink-soft">{new Date(item.expense_date).toLocaleDateString()}</td>
                    <td className="px-4 py-3 capitalize text-ink font-medium">{item.category.replace('_', ' ')}</td>
                    <td className="px-4 py-3 min-w-0">
                      <div className="font-medium text-ink truncate">{item.description || item.vendor_name || 'Expense entry'}</div>
                      <div className="text-xs text-ink-soft truncate">{item.vendor_name || item.payment_method || ''}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-ink"><PriceTag amount={money(item.amount)} size="sm" /></td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => onDelete(item)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson hover:text-crimson-dark hover:bg-crimson-light px-2.5 py-1.5 rounded-lg">
                        <Trash2 size={12} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {expenses.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-soft">No expenses recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-paper shadow-card overflow-hidden mt-6">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <PieChartIcon size={16} className="text-saffron" />
          <h2 className="text-base font-bold text-ink">Category Breakdown</h2>
        </div>
        <div className="flex flex-col md:flex-row p-5 gap-6">
          <div className="w-full md:w-1/2 h-64">
             {Object.keys(summary?.category_totals || {}).length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={Object.entries(summary?.category_totals || {}).map(([name, value]) => ({ name: name.replace('_', ' '), value: money(value) }))}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {Object.entries(summary?.category_totals || {}).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={['#d97706', '#059669', '#2563eb', '#db2777', '#8b5cf6', '#ea580c', '#14b8a6', '#f43f5e'][index % 8]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => `Rs ${value}`} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
             ) : (
                <div className="w-full h-full flex items-center justify-center text-sm text-ink-soft">
                  No data to display chart.
                </div>
             )}
          </div>
          
          <div className="w-full md:w-1/2 grid grid-cols-2 gap-3 h-fit">
            {Object.entries(summary?.category_totals || {}).map(([category, total], index) => {
               const color = ['#d97706', '#059669', '#2563eb', '#db2777', '#8b5cf6', '#ea580c', '#14b8a6', '#f43f5e'][index % 8];
               return (
                <div key={category} className="rounded-xl bg-paper-dark p-4 border border-border/50 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: color }} />
                  <p className="text-[11px] font-bold uppercase tracking-widest text-ink-soft/60 ml-2">{category.replace('_', ' ')}</p>
                  <PriceTag amount={money(total)} className="mt-1 text-lg font-bold text-ink ml-2" />
                </div>
               );
            })}
            {Object.keys(summary?.category_totals || {}).length === 0 && (
              <p className="col-span-full text-sm text-ink-soft text-center py-4">No category totals yet.</p>
            )}
          </div>
        </div>
      </section>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {pendingDelete && (
        <ConfirmSheet
          isOpen={!!pendingDelete}
          onClose={() => setPendingDelete(null)}
          title="Delete expense"
          description="Are you sure you want to delete this expense? This cannot be undone."
          dangerActionLabel="Delete expense"
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}

export default function OwnerExpensesPage() {
  return (
    <FeatureGate feature="expenses">
      <ExpensesContent />
    </FeatureGate>
  );
}
