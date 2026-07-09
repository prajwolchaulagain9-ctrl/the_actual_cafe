'use client';

import { useEffect, useState } from 'react';
import { Loader2, Plus, Ticket, Trash2 } from 'lucide-react';
import {
  createDiscount,
  deleteDiscount,
  listDiscounts,
  updateDiscount,
  type Discount,
  type DiscountPayload,
} from '@/lib/services/discountService';
import { Toast, ConfirmSheet, type ToastType } from '@/components/shared';

function todayLocal(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const EMPTY: DiscountPayload = {
  code: '',
  type: 'percentage',
  value: 10,
  min_order: 0,
  max_uses: null,
  valid_from: todayLocal(),
  valid_to: todayLocal(90),
  is_active: true,
};

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Discount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Discount | null>(null);
  const notify = (msg: string, type: ToastType) => setToast({ msg, type });
  const [form, setForm] = useState<DiscountPayload>(EMPTY);

  const load = () => {
    setLoading(true);
    listDiscounts()
      .then((data) => { setCoupons(data); setLoadError(null); })
      .catch(() => setLoadError('Could not load coupons. Please try again.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createDiscount({
        ...form,
        code: form.code.trim().toUpperCase(),
        valid_from: new Date(form.valid_from).toISOString(),
        valid_to: new Date(form.valid_to).toISOString(),
        max_uses: form.max_uses ? Number(form.max_uses) : null,
      });
      notify('Coupon created.', 'success');
      setForm(EMPTY);
      load();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(detail || 'Could not create coupon.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (coupon: Discount) => {
    try {
      await updateDiscount(coupon.id, { is_active: !coupon.is_active });
      notify(`Coupon ${coupon.is_active ? 'disabled' : 'enabled'}.`, 'success');
      load();
    } catch {
      notify('Could not update coupon. Please try again.', 'error');
    }
  };

  const remove = (coupon: Discount) => setPendingDelete(coupon);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const coupon = pendingDelete;
    setPendingDelete(null);
    try {
      await deleteDiscount(coupon.id);
      notify(`Coupon ${coupon.code} deleted.`, 'success');
      load();
    } catch {
      notify('Could not delete coupon. Please try again.', 'error');
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full pb-20 font-jakarta">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink font-fraunces flex items-center gap-2"><Ticket size={22} className="text-forest" /> Coupons</h1>
        <p className="text-sm text-ink-soft mt-1">Create promo codes customers can apply at checkout.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5">
        <form onSubmit={submit} className="bg-paper border border-border rounded-2xl p-5 h-fit">
          <h2 className="font-jakarta font-bold text-ink mb-4 flex items-center gap-2"><Plus size={18} /> New coupon</h2>
          <label className="block mb-3 text-sm font-semibold text-ink">
            Code
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WELCOME10" className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron uppercase" required />
          </label>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <label className="block text-sm font-semibold text-ink">
              Type
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as DiscountPayload['type'] })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron">
                <option value="percentage">Percentage %</option>
                <option value="flat">Flat Rs</option>
              </select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              Value
              <input type="number" min={0.01} step="0.01" value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" required />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <label className="block text-sm font-semibold text-ink">
              Min order (Rs)
              <input type="number" min={0} step="0.01" value={form.min_order} onChange={(e) => setForm({ ...form, min_order: Number(e.target.value) })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
            </label>
            <label className="block text-sm font-semibold text-ink">
              Max uses
              <input type="number" min={1} value={form.max_uses ?? ''} onChange={(e) => setForm({ ...form, max_uses: e.target.value ? Number(e.target.value) : null })} placeholder="∞" className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <label className="block text-sm font-semibold text-ink">
              Valid from
              <input type="date" value={form.valid_from} onChange={(e) => setForm({ ...form, valid_from: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" required />
            </label>
            <label className="block text-sm font-semibold text-ink">
              Valid to
              <input type="date" value={form.valid_to} onChange={(e) => setForm({ ...form, valid_to: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-border px-3 outline-none focus:border-saffron" required />
            </label>
          </div>
          {error && <p className="mb-3 text-sm text-crimson">{error}</p>}
          <button disabled={saving} className="min-h-11 w-full rounded-2xl bg-saffron text-white font-semibold flex items-center justify-center">
            {saving ? <Loader2 size={18} className="animate-spin" /> : 'Create coupon'}
          </button>
        </form>

        <div className="bg-paper border border-border rounded-2xl overflow-hidden">
          {loadError ? (
            <div className="p-8 text-center">
              <p className="text-sm text-crimson mb-3">{loadError}</p>
              <button onClick={load} className="h-9 px-4 rounded-2xl bg-saffron text-white text-sm font-semibold hover:bg-saffron-dark transition-colors">Retry</button>
            </div>
          ) : loading ? (
            <div className="p-8 flex items-center justify-center text-ink-soft"><Loader2 size={20} className="animate-spin mr-2" /> Loading…</div>
          ) : coupons.length === 0 ? (
            <div className="p-8 text-center text-ink-soft">No coupons yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-paper-dark text-ink-soft">
                  <tr>
                    <th className="text-left p-3 font-semibold">Code</th>
                    <th className="text-left p-3 font-semibold">Discount</th>
                    <th className="text-right p-3 font-semibold">Min</th>
                    <th className="text-right p-3 font-semibold">Used</th>
                    <th className="text-left p-3 font-semibold">Expires</th>
                    <th className="text-right p-3 font-semibold">Status</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c.id} className="border-t border-border">
                      <td className="p-3 font-bold text-ink">{c.code}</td>
                      <td className="p-3 text-ink-soft">{c.type === 'percentage' ? `${Number(c.value)}%` : `Rs ${Number(c.value)}`}</td>
                      <td className="p-3 text-right text-ink-soft">Rs {Number(c.min_order)}</td>
                      <td className="p-3 text-right text-ink-soft">{c.uses_count}{c.max_uses ? ` / ${c.max_uses}` : ''}</td>
                      <td className="p-3 text-ink-soft">{new Date(c.valid_to).toLocaleDateString()}</td>
                      <td className="p-3 text-right">
                        <button onClick={() => toggle(c)} className={`min-h-8 px-3 rounded-2xl text-xs font-bold ${c.is_active ? 'bg-forest-light text-forest' : 'bg-crimson-light text-crimson'}`}>
                          {c.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <button onClick={() => remove(c)} aria-label={`Delete ${c.code}`} className="min-h-8 min-w-8 rounded-2xl text-crimson hover:bg-crimson-light inline-flex items-center justify-center">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {pendingDelete && (
        <ConfirmSheet
          isOpen={!!pendingDelete}
          onClose={() => setPendingDelete(null)}
          title="Delete coupon"
          description={`Delete coupon ${pendingDelete.code}? This cannot be undone.`}
          dangerActionLabel="Delete coupon"
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
